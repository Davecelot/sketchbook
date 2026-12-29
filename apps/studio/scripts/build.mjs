import { build } from 'esbuild';
import { chmodSync, cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const studio = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(studio, '..', '..');
const dist = join(studio, 'dist');

rmSync(dist, { recursive: true, force: true });
mkdirSync(join(dist, 'ui'), { recursive: true });

await build({
  entryPoints: [join(studio, 'src/server/index.ts'), join(studio, 'src/server/cli.ts')],
  outdir: dist,
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  sourcemap: false,
  logLevel: 'warning',
  banner: { js: 'import { createRequire as __studioCreateRequire } from "node:module"; const require = __studioCreateRequire(import.meta.url);' },
});

writeFileSync(join(dist, 'cli.js'), `#!/usr/bin/env node\n${readFileSync(join(dist, 'cli.js'), 'utf8')}`);
chmodSync(join(dist, 'cli.js'), 0o755);

writeFileSync(
  join(dist, 'index.d.ts'),
  `export interface StudioOptions {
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

export declare function startStudio(options: StudioOptions): Promise<StudioHandle>;
export declare function parseStudioArgs(argv: string[]): StudioOptions & { help: boolean; json: boolean };
export declare function buildTokenGraph(root: string): unknown;
export declare function loadDecisions(root: string, lastCheck?: unknown): unknown;
export declare function decisionFieldValue(body: string, label: string): string;
export declare function assertSafeSymlinks(root: string, dir?: string): void;
export declare function parseInlineCode(text: string): Array<{ type: 'text' | 'code'; value: string }>;
export declare function isComponentName(name: string): boolean;
export declare function clampPan(panX: number, panY: number, width: number, height: number, zoom: number, keep?: number): { panX: number; panY: number };
export declare function containedRealpath(root: string, target: string): string | null;
export declare function readContainedFile(root: string, rel: string, maxBytes?: number): string | null;
export declare function readContainedBytes(root: string, rel: string, maxBytes?: number): Buffer | null;
export declare function resolveWorkspaceBundle(root: string): string | null;
export declare function workspacePreviewAssets(root: string, prefix: string): { prefix: string; bundle: string | null; tokens: string | null; fonts: string | null; built: boolean };
export declare function sanitizeWorkspaceFontsCss(root: string, css: string): string;
export declare function referencedWorkspaceFonts(root: string): Set<string>;
export declare function writeContainedFile(root: string, rel: string, text: string, maxBytes?: number): boolean;
export declare function listTokenFiles(root: string): string[];
export declare function parseMarkdown(text: string): unknown;
export declare function safeMarkdownHref(href: string): string | null;
export declare function previewTokenWrite(root: string, path: string, text: string): { path: string; before: string; after: string };
export declare function saveTokenWrite(root: string, path: string, text: string, confirm: unknown): { path: string; text: string };
export declare function exportTokens(root: string, format: string): { format: string; filename: string; body: string; mime: string };
export declare function isTokenWritablePath(rel: string): boolean;
export declare function terminalStatus(): { available: boolean; mode: string; adapter: string; reason: string };
export declare function terminalShellEnv(cwd: string): Record<string, string | undefined>;
export declare class TerminalHub {
  constructor(root: string);
  create(cwdRel?: string): { id: string; token: string; mode: string; adapter: string; reason: string; cwd: string };
  closeSession(id: string): void;
  close(): void;
  sweepNow(now?: number): void;
  sessionCount(): number;
  sessionCreatedAt(id: string): number | null;
  setSessionCreatedAt(id: string, createdAt: number): void;
}
export declare function loadWorkspace(root: string, lastCheck: unknown): unknown;
export declare function documentedDriftNotes(contract: unknown): number;
export declare function driftNotesLabel(count: number): string;
export declare function readStudioFile(root: string, rel: string): { path: string; text: string } | null;
export declare function isStudioReadablePath(rel: string): boolean;
export declare function safeHistory(item: unknown): unknown;
export declare function capHistoryOutput(text: string, cap?: number): string;
export declare const HISTORY_OUTPUT_CAP: number;
`,
);

await build({
  entryPoints: [join(studio, 'src/ui/main.ts')],
  outfile: join(dist, 'ui', 'studio.js'),
  bundle: true,
  platform: 'browser',
  format: 'esm',
  target: 'es2022',
  sourcemap: false,
  logLevel: 'warning',
  loader: { '.css': 'css', '.svg': 'file' },
  assetNames: 'assets/[name]',
});
cpSync(join(repo, 'generated/css/tokens.css'), join(dist, 'ui', 'tokens.css'));
cpSync(join(repo, 'generated/css/fonts.css'), join(dist, 'ui', 'fonts.css'));
cpSync(join(repo, 'brand/sketchbook-icon.svg'), join(dist, 'ui', 'sketchbook-icon.svg'));
cpSync(join(studio, 'src/server/pty-bridge.py'), join(dist, 'pty-bridge.py'));
cpSync(join(studio, 'vendor/xterm.css'), join(dist, 'ui', 'xterm.css'));
