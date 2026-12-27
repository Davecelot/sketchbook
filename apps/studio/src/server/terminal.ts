import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { randomBytes, timingSafeEqual } from 'node:crypto';
import { existsSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { canonicalRoot, isWithin } from '../../../../harness/plugin-core/paths.mjs';
import { containedRealpath } from './safe-fs.js';
import type { SocketLike } from './ws.js';

const MAX_SESSIONS = 4;
const IDLE_MS = 10 * 60 * 1000;
const UNATTACHED_GRACE_MS = 15_000;
const KILL_GRACE_MS = 2_000;
const require = createRequire(import.meta.url);

export type TerminalMode = 'pty' | 'fallback';

export interface TerminalStatus {
  available: boolean;
  mode: TerminalMode;
  adapter: 'node-pty' | 'python-pty' | 'pipe';
  reason: string;
}

interface Session {
  id: string;
  token: string;
  cwd: string;
  mode: TerminalMode;
  adapter: TerminalStatus['adapter'];
  child: ChildProcess | null;
  pty: { write(data: string): void; resize?(cols: number, rows: number): void; kill(signal?: string): void; onData(cb: (data: string) => void): void; onExit(cb: () => void): void } | null;
  socket: SocketLike | null;
  idle: ReturnType<typeof setTimeout> | null;
  killTimer: ReturnType<typeof setTimeout> | null;
  createdAt: number;
}

function tokensMatch(expected: string, given: string): boolean {
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

function pythonAvailable(): boolean {
  const result = spawnSync('python3', ['-c', 'import pty'], { encoding: 'utf8' });
  return result.status === 0;
}

function nodePtyAvailable(): boolean {
  try {
    require.resolve('node-pty');
    return true;
  } catch {
    return false;
  }
}

export function terminalStatus(): TerminalStatus {
  if (process.env.STUDIO_FORCE_PIPE === '1') {
    return { available: false, mode: 'fallback', adapter: 'pipe', reason: 'Native PTY is unavailable. Studio is using a pipe fallback.' };
  }
  if (nodePtyAvailable()) {
    return { available: true, mode: 'pty', adapter: 'node-pty', reason: 'Native PTY is available.' };
  }
  if (pythonAvailable()) {
    return { available: true, mode: 'pty', adapter: 'python-pty', reason: 'PTY adapter is available.' };
  }
  return { available: false, mode: 'fallback', adapter: 'pipe', reason: 'Native PTY is unavailable. Studio is using a pipe fallback.' };
}

function safeEnv(cwd: string): NodeJS.ProcessEnv {
  return {
    PATH: process.env.PATH ?? '/usr/bin:/bin',
    HOME: process.env.HOME ?? cwd,
    TERM: 'xterm-256color',
    LANG: process.env.LANG ?? 'C.UTF-8',
    USER: process.env.USER ?? 'studio',
    SHELL: process.env.SHELL && existsSync(process.env.SHELL) ? process.env.SHELL : '/bin/bash',
    PWD: cwd,
    PS1: 'sketchbook $ ',
    PROMPT_COMMAND: '',
  };
}

export function terminalShellEnv(cwd: string): NodeJS.ProcessEnv {
  return safeEnv(cwd);
}

function shellArgs(shell: string, interactive: boolean): string[] {
  const base = shell.endsWith('bash') ? ['--noprofile', '--norc'] : [];
  return interactive ? [...base, '-i'] : base;
}

function shellPath(): string {
  const shell = process.env.SHELL;
  if (shell && existsSync(shell) && !shell.includes('\0')) return shell;
  return existsSync('/bin/bash') ? '/bin/bash' : '/bin/sh';
}

export class TerminalHub {
  private sessions = new Map<string, Session>();
  private sweeper: ReturnType<typeof setInterval>;

  constructor(private root: string) {
    this.sweeper = setInterval(() => this.sweep(), 30_000);
    this.sweeper.unref?.();
  }

  status(): TerminalStatus {
    return terminalStatus();
  }

  create(cwdRel: string | undefined): { id: string; token: string; mode: TerminalMode; adapter: TerminalStatus['adapter']; reason: string; cwd: string } {
    if (this.sessions.size >= MAX_SESSIONS) {
      throw Object.assign(new Error('Terminal session limit reached.'), { status: 429 });
    }
    const realRoot = canonicalRoot(this.root);
    const wanted = cwdRel && cwdRel.trim() ? cwdRel : '.';
    if (wanted.includes('\0') || wanted.includes('..')) {
      throw Object.assign(new Error('Working directory is not allowed.'), { status: 400 });
    }
    const physical = containedRealpath(realRoot, wanted) ?? (wanted === '.' ? realRoot : null);
    if (!physical || !isWithin(realRoot, physical)) {
      throw Object.assign(new Error('Working directory is not allowed.'), { status: 400 });
    }
    const status = terminalStatus();
    const id = randomBytes(12).toString('hex');
    const token = randomBytes(24).toString('base64url');
    const session: Session = {
      id,
      token,
      cwd: physical,
      mode: status.mode,
      adapter: status.adapter,
      child: null,
      pty: null,
      socket: null,
      idle: null,
      killTimer: null,
      createdAt: Date.now(),
    };
    this.sessions.set(id, session);
    this.armIdle(session);
    return { id, token, mode: status.mode, adapter: status.adapter, reason: status.reason, cwd: physical };
  }

  attach(id: string, token: string, socket: SocketLike): boolean {
    const session = this.sessions.get(id);
    if (!session || !tokensMatch(session.token, token)) return false;
    if (session.socket) session.socket.close();
    session.socket = socket;
    this.armIdle(session);
    this.spawn(session);
    socket.onMessage((data) => this.onMessage(session, data));
    socket.onClose(() => this.closeSession(session.id));
    socket.send(JSON.stringify({ type: 'ready', mode: session.mode, adapter: session.adapter }));
    return true;
  }

  closeSession(id: string): void {
    const session = this.sessions.get(id);
    if (!session) return;
    this.sessions.delete(id);
    if (session.idle) clearTimeout(session.idle);
    this.kill(session);
    session.socket?.close();
  }

  close(): void {
    clearInterval(this.sweeper);
    for (const id of [...this.sessions.keys()]) this.closeSession(id);
  }

  private spawn(session: Session): void {
    if (session.child || session.pty) return;
    const env = safeEnv(session.cwd);
    const shell = shellPath();
    if (session.adapter === 'node-pty') {
      try {
        const pty = require('node-pty') as {
          spawn: (file: string, args: string[], opts: Record<string, unknown>) => Session['pty'];
        };
        const proc = pty.spawn(shell, shellArgs(shell, true), { name: 'xterm-256color', cols: 80, rows: 24, cwd: session.cwd, env });
        session.pty = proc;
        proc?.onData((data) => session.socket?.send(JSON.stringify({ type: 'data', data })));
        proc?.onExit(() => this.closeSession(session.id));
        return;
      } catch {
        session.adapter = pythonAvailable() ? 'python-pty' : 'pipe';
        session.mode = session.adapter === 'pipe' ? 'fallback' : 'pty';
      }
    }
    if (session.adapter === 'python-pty') {
      const bridge = join(dirname(fileURLToPath(import.meta.url)), 'pty-bridge.py');
      const child = spawn('python3', [bridge, session.cwd, shell], {
        cwd: session.cwd,
        env,
        stdio: ['pipe', 'pipe', 'pipe', 'pipe'],
      });
      session.child = child;
      child.stdout?.on('data', (chunk: Buffer) => session.socket?.send(JSON.stringify({ type: 'data', data: chunk.toString('utf8') })));
      child.on('exit', () => this.closeSession(session.id));
      return;
    }
    const child = spawn(shell, shellArgs(shell, false), {
      cwd: session.cwd,
      env,
      stdio: ['pipe', 'pipe', 'pipe'],
    });
    session.child = child;
    const forward = (chunk: Buffer) => session.socket?.send(JSON.stringify({ type: 'data', data: chunk.toString('utf8') }));
    child.stdout?.on('data', forward);
    child.stderr?.on('data', forward);
    child.on('exit', () => this.closeSession(session.id));
  }

  private onMessage(session: Session, raw: string): void {
    this.armIdle(session);
    let parsed: { type?: string; data?: string; cols?: number; rows?: number };
    try {
      parsed = JSON.parse(raw) as { type?: string; data?: string; cols?: number; rows?: number };
    } catch {
      return;
    }
    if (parsed.type === 'data' && typeof parsed.data === 'string') {
      if (parsed.data.length > 8192) return;
      session.pty?.write(parsed.data);
      session.child?.stdin?.write(parsed.data);
      return;
    }
    if (parsed.type === 'resize') {
      const cols = Math.min(400, Math.max(20, Number(parsed.cols) || 80));
      const rows = Math.min(200, Math.max(8, Number(parsed.rows) || 24));
      session.pty?.resize?.(cols, rows);
      const control = session.child?.stdio[3];
      if (control && 'write' in control) control.write(`resize ${cols} ${rows}\n`);
    }
  }

  private armIdle(session: Session): void {
    if (session.idle) clearTimeout(session.idle);
    session.idle = setTimeout(() => this.closeSession(session.id), IDLE_MS);
    session.idle.unref?.();
  }

  private kill(session: Session): void {
    const pid = session.child?.pid;
    try {
      session.pty?.kill('SIGTERM');
    } catch (error) {
      void error;
    }
    if (pid) {
      try {
        process.kill(pid, 'SIGTERM');
      } catch {
        session.child?.kill('SIGTERM');
      }
      session.killTimer = setTimeout(() => {
        try {
          if (pid) process.kill(pid, 'SIGKILL');
        } catch {
          session.child?.kill('SIGKILL');
        }
        try {
          session.pty?.kill('SIGKILL');
        } catch (error) {
          void error;
        }
      }, KILL_GRACE_MS);
      session.killTimer.unref?.();
    }
  }

  sweepNow(now = Date.now()): void {
    for (const session of this.sessions.values()) {
      if (!session.socket && now - session.createdAt > UNATTACHED_GRACE_MS) this.closeSession(session.id);
    }
  }

  sessionCount(): number {
    return this.sessions.size;
  }

  sessionCreatedAt(id: string): number | null {
    return this.sessions.get(id)?.createdAt ?? null;
  }

  setSessionCreatedAt(id: string, createdAt: number): void {
    const session = this.sessions.get(id);
    if (session) session.createdAt = createdAt;
  }

  private sweep(): void {
    this.sweepNow();
  }
}
