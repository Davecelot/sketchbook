import { spawn } from 'node:child_process';
import { resolveEngine } from '../../../../harness/plugin-core/engine.mjs';
import { parseEnvelope, type Envelope } from '../../../../harness/plugin-core/envelope.mjs';
import { resolveNodeExecutable } from '../../../../harness/plugin-core/node.mjs';
import { KILL_GRACE_MS, SPAWN_OPTIONS, buildArgv } from '../../../../harness/plugin-core/runner.mjs';
import type { ParsedCommand } from './allowlist.js';

export { KILL_GRACE_MS, SPAWN_OPTIONS };

const LINE_CAP = 2_000;
const OUTPUT_CAP = 1_000_000;

export interface SpawnResult {
  exitCode: number | null;
  stdout: string;
  stderr: string;
  envelope: Envelope | null;
  timedOut: boolean;
  cancelled: boolean;
}

export interface SpawnHooks {
  signal: AbortSignal;
  timeoutMs?: number;
  dryRun?: boolean;
  onLine?: (line: string, source: 'stdout' | 'stderr') => void;
}

export function argvFor(parsed: ParsedCommand, dryRun = false): string[] {
  const options = { ...parsed.options };
  if (parsed.command === 'audit-css') {
    return buildArgv(parsed.command, undefined, parsed.args, options, true);
  }
  return buildArgv(parsed.command, undefined, parsed.args, options, dryRun);
}

export async function runStudioCommand(root: string, parsed: ParsedCommand, hooks: SpawnHooks): Promise<SpawnResult> {
  if (hooks.signal.aborted) {
    return { exitCode: null, stdout: '', stderr: 'cancelled', envelope: null, timedOut: false, cancelled: true };
  }
  const engine = resolveEngine(root);
  const argv = argvFor(parsed, hooks.dryRun);
  return new Promise((resolve, reject) => {
    let stdout = '';
    let stderr = '';
    let lines = 0;
    let bytes = 0;
    let settled = false;
    let timedOut = false;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let killEscalation: ReturnType<typeof setTimeout> | undefined;

    const child = spawn(resolveNodeExecutable(), [engine.path, ...argv], {
      cwd: root,
      shell: SPAWN_OPTIONS.shell,
      stdio: ['ignore', 'pipe', 'pipe'],
      detached: process.platform !== 'win32',
    });

    const finish = (fn: () => void): void => {
      if (settled) return;
      settled = true;
      if (timer) clearTimeout(timer);
      hooks.signal.removeEventListener('abort', abort);
      fn();
    };

    const escalateKill = (): void => {
      if (child.pid && process.platform !== 'win32') {
        try {
          process.kill(-child.pid, 'SIGKILL');
          return;
        } catch {
          child.kill('SIGKILL');
        }
      }
      child.kill('SIGKILL');
    };

    const killTree = (): void => {
      if (child.pid && process.platform !== 'win32') {
        try {
          process.kill(-child.pid, 'SIGTERM');
        } catch {
          child.kill('SIGTERM');
        }
      } else child.kill('SIGTERM');
      killEscalation ??= setTimeout(escalateKill, KILL_GRACE_MS);
    };

    const abort = (): void => {
      cancelled = true;
      killTree();
    };
    hooks.signal.addEventListener('abort', abort);

    if (hooks.timeoutMs !== undefined) {
      timer = setTimeout(() => {
        timedOut = true;
        killTree();
      }, hooks.timeoutMs);
    }

    const record = (text: string, source: 'stdout' | 'stderr'): void => {
      bytes += Buffer.byteLength(text, 'utf8');
      if (source === 'stdout') stdout += text;
      else stderr += text;
      if (bytes > OUTPUT_CAP) {
        killTree();
        return;
      }
      for (const line of text.split('\n')) {
        if (!line) continue;
        if (lines >= LINE_CAP) continue;
        lines += 1;
        hooks.onLine?.(line, source);
      }
    };

    child.stdout?.on('data', (chunk: Buffer) => record(chunk.toString('utf8'), 'stdout'));
    child.stderr?.on('data', (chunk: Buffer) => record(chunk.toString('utf8'), 'stderr'));
    child.on('error', (error) => {
      if (killEscalation) clearTimeout(killEscalation);
      finish(() => reject(error));
    });
    child.on('close', (code) => {
      if (killEscalation) clearTimeout(killEscalation);
      finish(() => {
        let envelope: Envelope | null;
        try {
          envelope = parseEnvelope(stdout, parsed.command);
        } catch {
          envelope = null;
        }
        resolve({
          exitCode: code,
          stdout,
          stderr,
          envelope,
          timedOut,
          cancelled: cancelled || hooks.signal.aborted,
        });
      });
    });
  });
}

export function childPidAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}
