import { randomBytes } from 'node:crypto';
import { spawn } from 'node:child_process';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { canonicalRoot, isWithin, resolveInside } from '../../../../harness/plugin-core/paths.mjs';
import { TerminalHub } from './terminal.js';
import { exportTokens, previewTokenWrite, saveTokenWrite } from './tokens-edit.js';
import { upgradeWebSocket } from './ws.js';
import {
  readWorkspaceBundle,
  readWorkspaceFontFile,
  readWorkspaceFontsCss,
  readWorkspaceTokens,
  workspacePreviewAssets,
} from './workspace-assets.js';
import { CommandRejectedError, parseStudioCommand } from './allowlist.js';
import { escapeHtml, escapeJson } from './escape.js';
import { decisionSummaries, loadDecisions } from './decisions.js';
import { confirmPreview, createPreview, finishPreview, StalePreviewError } from './preview.js';
import { CommandQueue } from './queue.js';
import {
  applySecurityHeaders,
  csrfMatches,
  hostAllowed,
  isMutating,
  LOOPBACK,
  mutatingOriginAllowed,
  readJsonBody,
} from './security.js';
import { EventHub } from './sse.js';
import { buildTokenGraph } from './token-graph.js';
import { componentDetail, listTokenFiles, loadWorkspace, readStudioFile, type Finding } from './workspace.js';

export interface StudioOptions {
  root: string;
  port?: number;
  host?: string;
  open?: boolean;
}

export interface StudioHandle {
  port: number;
  host: string;
  csrf: string;
  url: string;
  root: string;
  close(): Promise<void>;
}

export interface StudioCliOptions extends StudioOptions {
  help: boolean;
  json: boolean;
}

const UI_ROOT = join(dirname(fileURLToPath(import.meta.url)), 'ui');
const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.map': 'application/json',
};

export function parseStudioArgs(argv: string[]): StudioCliOptions {
  const options: StudioCliOptions = { root: process.cwd(), port: 4317, host: LOOPBACK, open: true, help: false, json: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i] ?? '';
    if (arg === '--help' || arg === '-h') options.help = true;
    else if (arg === '--no-open') options.open = false;
    else if (arg === '--open') options.open = true;
    else if (arg === '--json') options.json = true;
    else if (arg === '--port') options.port = parsePortArg(argv[++i]);
    else if (arg.startsWith('--port=')) options.port = parsePortArg(arg.slice(7));
    else if (arg === '--root') options.root = argv[++i] ?? options.root;
    else if (arg.startsWith('--root=')) options.root = arg.slice(7);
    else if (arg === '--host') options.host = argv[++i] ?? options.host;
    else if (arg.startsWith('--host=')) options.host = arg.slice(7);
    else throw new Error(`Unknown option ${arg}`);
  }
  return options;
}

export function parsePortArg(raw: string | undefined): number {
  if (raw === undefined || !/^\d+$/.test(raw)) throw new Error('Port must be an integer from 0 to 65535.');
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Port must be an integer from 0 to 65535.');
  return port;
}

function send(res: ServerResponse, status: number, body: unknown, kind: 'html' | 'api' | 'asset' = 'api'): void {
  applySecurityHeaders(res, kind);
  const payload = typeof body === 'string' ? body : JSON.stringify(body);
  res.writeHead(status, { 'Content-Type': kind === 'html' ? 'text/html; charset=utf-8' : 'application/json; charset=utf-8' });
  res.end(payload);
}

function htmlPage(csrf: string, port: number, workspace: string): string {
  const boot = escapeJson({ csrf, port, host: LOOPBACK, workspace });
  const preview = workspacePreviewAssets(workspace, 'sb');
  const workspaceCss = [
    preview.tokens ? '  <link rel="stylesheet" href="/workspace/tokens.css">' : '',
    preview.fonts ? '  <link rel="stylesheet" href="/workspace/fonts.css">' : '',
  ].filter(Boolean).join('\n');
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="studio-csrf" content="${escapeHtml(csrf)}">
  <meta http-equiv="Cache-Control" content="no-store">
  <title>Sketchbook Studio</title>
  <link rel="icon" href="/sketchbook-icon.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/tokens.css">
  <link rel="stylesheet" href="/fonts.css">
${workspaceCss ? `${workspaceCss}\n` : ''}  <link rel="stylesheet" href="/studio.css">
  <link rel="stylesheet" href="/xterm.css">
  <script type="application/json" id="studio-boot">${boot}</script>
</head>
<body>
  <div id="app"></div>
  <script type="module" src="/studio.js"></script>
</body>
</html>`;
}

function openBrowser(url: string): void {
  const command = process.platform === 'darwin' ? 'open' : process.platform === 'win32' ? 'explorer' : 'xdg-open';
  spawn(command, [url], { shell: false, stdio: 'ignore', detached: true }).unref();
}

export async function startStudio(options: StudioOptions): Promise<StudioHandle> {
  const host = options.host ?? LOOPBACK;
  if (host !== LOOPBACK) {
    throw new Error(`Studio binds ${LOOPBACK} only. Refusing host "${host}".`);
  }
  const root = canonicalRoot(options.root);
  resolveInside(root, 'harness.config.json');
  const csrf = randomBytes(32).toString('base64url');
  const hub = new EventHub();
  const queue = new CommandQueue(root, hub);
  const terminals = new TerminalHub(root);
  let lastCheck: { errors: Finding[]; warnings: Finding[]; at: string | null; exitCode: number | null } = {
    errors: [],
    warnings: [],
    at: null,
    exitCode: null,
  };

  const server = createServer(async (req, res) => {
    try {
      await handle(req, res);
    } catch (error) {
      const status = typeof error === 'object' && error && 'status' in error ? Number((error as { status: number }).status) : 500;
      send(res, status || 500, { error: error instanceof Error ? error.message : String(error) });
    }
  });

  const portWanted = options.port ?? 4317;

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(portWanted, LOOPBACK, () => resolve());
  });

  server.on('upgrade', (req, socket, head) => {
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : portWanted;
    if (!hostAllowed(req, port)) {
      socket.destroy();
      return;
    }
    const origin = req.headers.origin;
    if (typeof origin !== 'string' || !mutatingOriginAllowed(req, port) || origin === '') {
      socket.destroy();
      return;
    }
    const urlObj = new URL(req.url ?? '/', `http://${LOOPBACK}:${port}`);
    if (urlObj.pathname !== '/api/terminal/socket') {
      socket.destroy();
      return;
    }
    const id = urlObj.searchParams.get('session') ?? '';
    const token = urlObj.searchParams.get('token') ?? '';
    const ws = upgradeWebSocket(req, socket, head);
    if (!ws) return;
    if (!id || !token || !terminals.attach(id, token, ws)) {
      ws.close();
    }
  });

  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : portWanted;
  const url = `http://${LOOPBACK}:${port}`;

  async function handle(req: IncomingMessage, res: ServerResponse): Promise<void> {
    if (!hostAllowed(req, port)) {
      applySecurityHeaders(res, 'api');
      res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: 'Host is not allowed.' }));
      return;
    }
    const method = req.method ?? 'GET';
    const urlObj = new URL(req.url ?? '/', url);
    if (isMutating(method)) {
      if (!mutatingOriginAllowed(req, port) || !csrfMatches(csrf, header(req, 'x-studio-csrf'))) {
        send(res, 403, { error: 'Forbidden.' });
        return;
      }
    }

    if (method === 'GET' && urlObj.pathname === '/favicon.ico') {
      const icon = join(UI_ROOT, 'sketchbook-icon.svg');
      if (existsSync(icon)) {
        applySecurityHeaders(res, 'asset');
        res.writeHead(200, { 'Content-Type': 'image/svg+xml' });
        res.end(readFileSync(icon));
        return;
      }
      applySecurityHeaders(res, 'asset');
      res.writeHead(204);
      res.end();
      return;
    }

    if (method === 'GET' && (urlObj.pathname === '/' || urlObj.pathname === '/index.html')) {
      applySecurityHeaders(res, 'html');
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(htmlPage(csrf, port, root));
      return;
    }

    if (method === 'GET' && urlObj.pathname === '/api/events') {
      applySecurityHeaders(res, 'api');
      hub.attach(res, header(req, 'last-event-id'));
      return;
    }

    if (method === 'GET' && urlObj.pathname === '/api/workspace') {
      const workspace = loadWorkspace(root, lastCheck);
      send(res, 200, {
        ...workspace,
        preview: workspacePreviewAssets(root, workspace.prefix),
        queue: queue.state(),
        history: queue.history().map(safeHistory),
        decisions: decisionSummaries(loadDecisions(root, lastCheck)),
        tokens: listTokenFiles(root),
        port,
      });
      return;
    }

    if (method === 'GET' && urlObj.pathname === '/api/tokens/graph') {
      send(res, 200, buildTokenGraph(root));
      return;
    }

    if (method === 'GET' && urlObj.pathname === '/api/tokens/export') {
      const format = urlObj.searchParams.get('format') ?? 'json';
      const exported = exportTokens(root, format);
      applySecurityHeaders(res, 'api');
      res.writeHead(200, {
        'Content-Type': exported.mime,
        'Content-Disposition': `attachment; filename="${exported.filename}"`,
      });
      res.end(exported.body);
      return;
    }

    if (method === 'POST' && urlObj.pathname === '/api/tokens/preview') {
      const body = (await readJsonBody(req)) as { path?: unknown; text?: unknown };
      if (typeof body.path !== 'string' || typeof body.text !== 'string') {
        send(res, 400, { error: 'Token preview needs a path and text.' });
        return;
      }
      send(res, 200, previewTokenWrite(root, body.path, body.text));
      return;
    }

    if (method === 'POST' && urlObj.pathname === '/api/tokens/save') {
      const body = (await readJsonBody(req)) as { path?: unknown; text?: unknown; confirm?: unknown };
      if (typeof body.path !== 'string' || typeof body.text !== 'string') {
        send(res, 400, { error: 'Token save needs a path and text.' });
        return;
      }
      send(res, 200, saveTokenWrite(root, body.path, body.text, body.confirm));
      return;
    }

    if (method === 'GET' && urlObj.pathname === '/api/terminal') {
      send(res, 200, terminals.status());
      return;
    }

    if (method === 'POST' && urlObj.pathname === '/api/terminal/sessions') {
      const body = (await readJsonBody(req)) as { cwd?: unknown };
      const cwd = typeof body.cwd === 'string' ? body.cwd : '.';
      send(res, 200, terminals.create(cwd));
      return;
    }

    if (method === 'POST' && urlObj.pathname === '/api/terminal/close') {
      const body = (await readJsonBody(req)) as { id?: unknown };
      if (typeof body.id === 'string') terminals.closeSession(body.id);
      send(res, 200, { ok: true });
      return;
    }

    if (method === 'GET' && urlObj.pathname === '/api/tokens/file') {
      const rel = urlObj.searchParams.get('path') ?? '';
      const file = readStudioFile(root, rel);
      if (!file) {
        send(res, 404, { error: 'File is not available.' });
        return;
      }
      send(res, 200, file);
      return;
    }

    if (method === 'GET' && urlObj.pathname === '/api/decisions') {
      send(res, 200, { decisions: loadDecisions(root, lastCheck) });
      return;
    }

    if (method === 'GET' && urlObj.pathname.startsWith('/api/components/')) {
      let name: string;
      try {
        name = decodeURIComponent(urlObj.pathname.slice('/api/components/'.length));
      } catch {
        send(res, 400, { error: 'Invalid component name.' });
        return;
      }
      if (!/^[A-Za-z0-9 _-]+$/.test(name)) {
        send(res, 400, { error: 'Invalid component name.' });
        return;
      }
      const detail = componentDetail(root, name);
      if (!detail) {
        send(res, 404, { error: 'Unknown component.' });
        return;
      }
      send(res, 200, detail);
      return;
    }

    if (method === 'GET' && urlObj.pathname === '/api/queue') {
      send(res, 200, queue.state());
      return;
    }

    if (method === 'POST' && urlObj.pathname === '/api/commands') {
      const body = (await readJsonBody(req)) as { command?: unknown; args?: unknown; options?: unknown };
      const parsed = parseStudioCommand(root, body);
      if (parsed.write) {
        send(res, 400, { error: 'Write commands need a dry-run preview and confirm.' });
        return;
      }
      const item = queue.enqueue(parsed, false);
      send(res, 202, { id: item.id, queue: queue.state() });
      if (parsed.command === 'check' || parsed.command === 'doctor') {
        queue.onComplete(item.id, (_ok, done) => applyCheckResult(parsed.command, done.result));
      }
      return;
    }

    if (method === 'POST' && urlObj.pathname === '/api/preview') {
      const body = (await readJsonBody(req)) as { command?: unknown; args?: unknown; options?: unknown };
      const preview = await createPreview(root, body);
      send(res, 200, preview);
      return;
    }

    if (method === 'POST' && urlObj.pathname === '/api/apply') {
      const body = (await readJsonBody(req)) as { operationId?: unknown; fingerprint?: unknown; confirm?: unknown };
      try {
        const { parsed, record } = await confirmPreview(root, body);
        const item = queue.enqueue(parsed, false);
        queue.onComplete(item.id, (ok) => finishPreview(record, ok));
        send(res, 202, { id: item.id, queue: queue.state() });
      } catch (error) {
        if (error instanceof StalePreviewError) {
          send(res, 409, { error: error.message, code: error.code });
          return;
        }
        const status = typeof error === 'object' && error && 'status' in error ? Number((error as { status: number }).status) : 0;
        if (status === 409) {
          send(res, 409, { error: error instanceof Error ? error.message : String(error) });
          return;
        }
        throw error;
      }
      return;
    }

    if (method === 'POST' && urlObj.pathname === '/api/queue/clear') {
      queue.clear();
      send(res, 200, queue.state());
      return;
    }

    if (method === 'POST' && urlObj.pathname === '/api/queue/resume') {
      queue.resume();
      send(res, 200, queue.state());
      return;
    }

    const cancel = urlObj.pathname.match(/^\/api\/runs\/([^/]+)\/cancel$/);
    if (method === 'POST' && cancel) {
      const ok = queue.cancel(cancel[1] ?? '');
      send(res, ok ? 200 : 404, { ok });
      return;
    }

    if (method === 'GET' && urlObj.pathname === '/workspace/tokens.css') {
      const text = readWorkspaceTokens(root);
      applySecurityHeaders(res, 'asset');
      res.writeHead(text == null ? 404 : 200, { 'Content-Type': 'text/css; charset=utf-8' });
      res.end(text ?? '');
      return;
    }

    if (method === 'GET' && urlObj.pathname === '/workspace/fonts.css') {
      const text = readWorkspaceFontsCss(root);
      applySecurityHeaders(res, 'asset');
      res.writeHead(text == null ? 404 : 200, { 'Content-Type': 'text/css; charset=utf-8' });
      res.end(text ?? '');
      return;
    }

    if (method === 'GET' && urlObj.pathname === '/workspace/bundle.js') {
      const bundle = readWorkspaceBundle(root);
      if (!bundle) {
        send(res, 404, { error: 'Workspace bundle is not built.' });
        return;
      }
      applySecurityHeaders(res, 'asset');
      res.writeHead(200, { 'Content-Type': bundle.type });
      res.end(bundle.body);
      return;
    }

    if (method === 'GET' && urlObj.pathname.startsWith('/workspace/font/')) {
      const font = readWorkspaceFontFile(root, urlObj.pathname.slice('/workspace/font/'.length));
      if (!font) {
        send(res, 404, { error: 'Font file is not available.' });
        return;
      }
      applySecurityHeaders(res, 'asset');
      res.writeHead(200, { 'Content-Type': font.type });
      res.end(font.body);
      return;
    }

    if (method === 'GET') {
      const file = urlObj.pathname === '/studio.css' ? 'studio.css' : urlObj.pathname.replace(/^\//, '');
      if (file.includes('..') || file.includes('\\')) {
        send(res, 400, { error: 'Invalid path.' });
        return;
      }
      const disk = join(UI_ROOT, file);
      if (existsSync(disk)) {
        const realUi = canonicalRoot(UI_ROOT);
        const realTarget = realpathSync(disk);
        if (!isWithin(realUi, realTarget)) {
          send(res, 400, { error: 'Invalid path.' });
          return;
        }
        const type = MIME[extname(realTarget)];
        if (type) {
          applySecurityHeaders(res, 'asset');
          res.writeHead(200, { 'Content-Type': type });
          res.end(readFileSync(realTarget));
          return;
        }
      }
    }

    send(res, 404, { error: 'Not found.' });
  }

  function applyCheckResult(command: string, result: { exitCode: number | null; envelope: { errors?: Array<{ file: string | null; msg: string; fix: string | null; token?: string; check?: string }>; warnings?: Array<string | { file: string | null; msg: string; fix: string | null; token?: string; check?: string }>; data?: unknown } | null } | undefined): void {
    if (!result) return;
    const envelope = result.envelope;
    const data = envelope?.data as { results?: Array<{ id: string; errors: Finding[]; warnings: Finding[] }> } | undefined;
    const errors: Finding[] = [];
    const warnings: Finding[] = [];
    if (data?.results) {
      for (const item of data.results) {
        for (const issue of item.errors ?? []) errors.push({ ...issue, severity: 'error', check: item.id, message: (issue as Finding).message ?? (issue as { msg?: string }).msg ?? '' });
        for (const issue of item.warnings ?? []) warnings.push({ ...issue, severity: 'warning', check: item.id, message: (issue as Finding).message ?? (issue as { msg?: string }).msg ?? '' });
      }
    } else {
      for (const issue of envelope?.errors ?? []) errors.push({ severity: 'error', check: issue.check ?? command, file: issue.file, message: issue.msg, token: issue.token, fix: issue.fix });
      for (const issue of envelope?.warnings ?? []) {
        if (typeof issue === 'string') warnings.push({ severity: 'warning', check: command, file: null, message: issue, fix: null });
        else warnings.push({ severity: 'warning', check: issue.check ?? command, file: issue.file, message: issue.msg, token: issue.token, fix: issue.fix });
      }
    }
    lastCheck = { errors, warnings, at: new Date().toISOString(), exitCode: result.exitCode };
  }

  if (options.open !== false) openBrowser(url);

  return {
    port,
    host: LOOPBACK,
    csrf,
    url,
    root,
    close: () =>
      new Promise((resolve, reject) => {
        queue.close();
        hub.close();
        terminals.close();
        server.closeAllConnections?.();
        server.close((error) => (error ? reject(error) : resolve()));
      }),
  };
}

function header(req: IncomingMessage, name: string): string | undefined {
  const value = req.headers[name];
  return Array.isArray(value) ? value[0] : value;
}

export const HISTORY_OUTPUT_CAP = 65_536;

export function capHistoryOutput(text: string, cap = HISTORY_OUTPUT_CAP): string {
  if (text.length <= cap) return text;
  return text.slice(0, cap);
}

export function safeHistory(item: {
  id: string;
  command: { command: string; args?: string[] };
  status: string;
  result?: { exitCode: number | null; stdout?: string; stderr?: string };
  durationMs?: number;
}) {
  const stdout = item.result?.stdout ?? '';
  const stderr = item.result?.stderr ?? '';
  const joined = stdout && stderr ? `${stdout}\n${stderr}` : stdout || stderr;
  return {
    id: item.id,
    command: item.command.command,
    args: item.command.args ?? [],
    status: item.status,
    exitCode: item.result?.exitCode ?? null,
    durationMs: item.durationMs ?? null,
    output: capHistoryOutput(joined),
  };
}

export { CommandRejectedError };
