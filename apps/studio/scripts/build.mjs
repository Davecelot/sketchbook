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
  close(): Promise<void>;
}

export declare function startStudio(options: StudioOptions): Promise<StudioHandle>;
export declare function parseStudioArgs(argv: string[]): StudioOptions & { help: boolean };
export declare function buildTokenGraph(root: string): unknown;
export declare function loadDecisions(root: string, lastCheck?: unknown): unknown;
export declare function assertSafeSymlinks(root: string, dir?: string): void;
export declare function parseInlineCode(text: string): Array<{ type: 'text' | 'code'; value: string }>;
export declare function containedRealpath(root: string, target: string): string | null;
export declare function readContainedFile(root: string, rel: string, maxBytes?: number): string | null;
export declare function listTokenFiles(root: string): string[];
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
