import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import type { Command, OptionSpecs } from '../types.mjs';

const options = {
  port: { type: 'string', value: 'n', description: 'Port to bind on 127.0.0.1 (default 4317; 0 picks a free port)' },
  root: { type: 'string', value: 'dir', description: 'Project root (default: current folder)' },
  host: { type: 'string', value: 'addr', description: 'Bind address. Only 127.0.0.1 is allowed' },
  open: { type: 'boolean', description: 'Open the dashboard in a browser (default)' },
  'no-open': { type: 'boolean', description: 'Start the server without opening a browser' },
} satisfies OptionSpecs;

const MISSING = `Sketchbook Studio is not installed.
Install it with:
  npm install -D @usesketchbook/studio`;

async function loadStudio(): Promise<{ startStudio: (options: { root: string; port?: number; host?: string; open?: boolean }) => Promise<{ url: string; port: number; host: string; root: string; close: () => Promise<void> }> }> {
  if (process.env.SKETCHBOOK_STUDIO_RESOLVE === 'missing') {
    throw Object.assign(new Error(MISSING), { fix: 'npm install -D @usesketchbook/studio' });
  }
  try {
    const specifier = '@usesketchbook/studio';
    return (await import(specifier)) as { startStudio: (options: { root: string; port?: number; host?: string; open?: boolean }) => Promise<{ url: string; port: number; host: string; root: string; close: () => Promise<void> }> };
  } catch {
    const cliRoot = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
    const local = join(cliRoot, 'apps', 'studio', 'dist', 'index.js');
    if (existsSync(local)) {
      return (await import(pathToFileURL(local).href)) as { startStudio: (options: { root: string; port?: number; host?: string; open?: boolean }) => Promise<{ url: string; port: number; host: string; root: string; close: () => Promise<void> }> };
    }
    throw Object.assign(new Error(MISSING), { fix: 'npm install -D @usesketchbook/studio' });
  }
}

export default {
  name: 'studio',
  group: 'project',
  summary: 'Open Sketchbook Studio, a local dashboard for this workspace, on 127.0.0.1. Install the optional package with `npm install -D @usesketchbook/studio`.',
  args: [],
  options,
  examples: ['sketchbook studio', 'sketchbook studio --port 4317 --no-open', 'sketchbook studio --root .'],
  mutates: false,
  dryRun: false,
  async run({ root, args, options: flags, out, json }) {
    if (args.length) return { errors: [{ msg: 'Studio does not take arguments.', fix: 'Run sketchbook help studio.' }] };
    const host = flags.host ?? '127.0.0.1';
    if (host !== '127.0.0.1') {
      return { errors: [{ msg: `Studio binds 127.0.0.1 only. Refusing host "${host}".`, fix: 'Omit --host or pass --host 127.0.0.1.' }] };
    }
    if (flags.port !== undefined && !/^\d+$/.test(flags.port)) {
      return { errors: [{ msg: `Port "${flags.port}" must be an integer from 0 to 65535.`, fix: 'Pass --port 4317 or --port 0.' }] };
    }
    const port = flags.port === undefined ? 4317 : Number(flags.port);
    if (!Number.isInteger(port) || port < 0 || port > 65535) {
      return { errors: [{ msg: `Port "${flags.port}" must be an integer from 0 to 65535.`, fix: 'Pass --port 4317 or --port 0.' }] };
    }
    let studio;
    try {
      studio = await loadStudio();
    } catch (error) {
      const message = error instanceof Error ? error.message : MISSING;
      return { errors: [{ msg: message, fix: 'npm install -D @usesketchbook/studio' }], exitCode: 1 };
    }
    const handle = await studio.startStudio({
      root: flags.root ? flags.root : root,
      port,
      host,
      open: flags['no-open'] ? false : flags.open !== false,
    });
    if (json) {
      process.stdout.write(`${JSON.stringify({ url: handle.url, host: handle.host, port: handle.port, root: handle.root })}\n`);
    } else {
      out(`Sketchbook Studio ${handle.url}`);
    }
    const shutdown = (): void => {
      void handle.close().finally(() => {
        process.exit(0);
      });
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
    await new Promise(() => {});
    return {};
  },
} satisfies Command<typeof options>;
