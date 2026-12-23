import { randomUUID } from 'node:crypto';
import { commandKey, type ParsedCommand } from './allowlist.js';
import type { EventHub } from './sse.js';
import { runStudioCommand, type SpawnResult } from './spawn.js';

export type QueueState = 'idle' | 'running' | 'queued' | 'paused';

export interface QueueItem {
  id: string;
  command: ParsedCommand;
  dryRun: boolean;
  status: 'queued' | 'running' | 'done' | 'error' | 'cancelled';
}

const QUEUE_LIMIT = 32;
const DEFAULT_TIMEOUT_MS = 180_000;

export class CommandQueue {
  #root: string;
  #hub: EventHub;
  #items: QueueItem[] = [];
  #active: { item: QueueItem; abort: AbortController; pid?: number } | null = null;
  #paused = false;
  #history: Array<QueueItem & { result?: SpawnResult; durationMs?: number }> = [];
  #listeners = new Map<string, Array<(ok: boolean, item: QueueItem & { result?: SpawnResult }) => void>>();
  #closed = false;

  constructor(root: string, hub: EventHub) {
    this.#root = root;
    this.#hub = hub;
  }

  onComplete(id: string, listener: (ok: boolean, item: QueueItem & { result?: SpawnResult; durationMs?: number }) => void): void {
    const list = this.#listeners.get(id) ?? [];
    list.push(listener);
    this.#listeners.set(id, list);
  }

  #notify(id: string, ok: boolean, item: QueueItem & { result?: SpawnResult; durationMs?: number }): void {
    for (const listener of this.#listeners.get(id) ?? []) listener(ok, item);
    this.#listeners.delete(id);
  }

  state(): { state: QueueState; queued: number; items: QueueItem[]; paused: boolean; active: QueueItem | null } {
    const queued = this.#items.filter((item) => item.status === 'queued').length;
    let state: QueueState = 'idle';
    if (this.#paused) state = 'paused';
    else if (this.#active) state = queued ? 'queued' : 'running';
    else if (queued) state = 'queued';
    return { state, queued, items: this.#items.map((item) => ({ ...item })), paused: this.#paused, active: this.#active?.item ?? null };
  }

  history() {
    return this.#history.slice(-50);
  }

  enqueue(command: ParsedCommand, dryRun = false): QueueItem {
    if (this.#closed) throw Object.assign(new Error('Studio is shutting down.'), { status: 503 });
    if (this.#items.filter((item) => item.status === 'queued' || item.status === 'running').length >= QUEUE_LIMIT) {
      throw Object.assign(new Error('The command queue is full.'), { status: 429 });
    }
    if (command.readOnly) {
      const key = commandKey(command);
      const duplicate = this.#items.find((item) => item.status === 'queued' && item.command.readOnly && commandKey(item.command) === key && item.dryRun === dryRun);
      if (duplicate) return duplicate;
    }
    const item: QueueItem = { id: randomUUID(), command, dryRun, status: 'queued' };
    this.#items.push(item);
    this.#hub.emit('queued', item.id, { command: command.command, args: command.args, dryRun });
    void this.#pump();
    return item;
  }

  clear(): void {
    for (const item of this.#items) {
      if (item.status === 'queued') {
        item.status = 'cancelled';
        this.#notify(item.id, false, item);
      }
    }
    this.#items = this.#items.filter((item) => item.status === 'running');
    this.#paused = false;
    void this.#pump();
  }

  resume(): void {
    this.#paused = false;
    void this.#pump();
  }

  cancel(id: string): boolean {
    const queued = this.#items.find((item) => item.id === id && item.status === 'queued');
    if (queued) {
      queued.status = 'cancelled';
      this.#items = this.#items.filter((item) => item.id !== id);
      this.#hub.emit('done', id, { cancelled: true });
      this.#notify(id, false, queued);
      return true;
    }
    if (this.#active?.item.id === id) {
      this.#active.abort.abort();
      return true;
    }
    return false;
  }

  async #pump(): Promise<void> {
    if (this.#active || this.#paused) return;
    const next = this.#items.find((item) => item.status === 'queued');
    if (!next) return;
    next.status = 'running';
    const abort = new AbortController();
    this.#active = { item: next, abort };
    this.#hub.emit('started', next.id, { command: next.command.command, args: next.command.args, dryRun: next.dryRun });
    const started = Date.now();
    try {
      const result = await runStudioCommand(this.#root, next.command, {
        signal: abort.signal,
        timeoutMs: DEFAULT_TIMEOUT_MS,
        dryRun: next.dryRun,
        onLine: (line, source) => this.#hub.emit(source, next.id, { line }),
      });
      const failed = result.cancelled || result.timedOut || (result.exitCode !== 0 && result.exitCode !== 2);
      next.status = result.cancelled ? 'cancelled' : failed ? 'error' : 'done';
      this.#history.push({ ...next, result, durationMs: Date.now() - started });
      if (failed) this.#hub.emit('error', next.id, { exitCode: result.exitCode, stderr: result.stderr, timedOut: result.timedOut, cancelled: result.cancelled });
      else this.#hub.emit('result', next.id, { exitCode: result.exitCode, envelope: result.envelope });
      this.#hub.emit('done', next.id, { exitCode: result.exitCode, durationMs: Date.now() - started, status: next.status });
      this.#notify(next.id, !failed, { ...next, result, durationMs: Date.now() - started });
      this.#items = this.#items.filter((item) => item.id !== next.id);
      const remaining = this.#items.some((item) => item.status === 'queued');
      if (failed && remaining) this.#paused = true;
    } catch (error) {
      next.status = 'error';
      this.#hub.emit('error', next.id, { message: error instanceof Error ? error.message : String(error) });
      this.#hub.emit('done', next.id, { status: 'error' });
      this.#notify(next.id, false, next);
      this.#items = this.#items.filter((item) => item.id !== next.id);
      if (this.#items.some((item) => item.status === 'queued')) this.#paused = true;
    } finally {
      this.#active = null;
      if (!this.#paused && !this.#closed) void this.#pump();
    }
  }

  close(): void {
    this.#closed = true;
    this.#paused = true;
    for (const item of this.#items) {
      if (item.status === 'queued') {
        item.status = 'cancelled';
        this.#notify(item.id, false, item);
      }
    }
    this.#items = [];
    this.#active?.abort.abort();
  }
}
