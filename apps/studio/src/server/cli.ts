import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseStudioArgs, startStudio } from './http.js';

const HELP = `Usage: sketchbook-studio [--port <n>] [--root <dir>] [--host <addr>] [--open] [--no-open] [--json]

Start Sketchbook Studio on 127.0.0.1 for the current project.
`;

export function parsePort(raw: string | undefined): number {
  if (raw === undefined) return 4317;
  if (!/^\d+$/.test(raw)) throw new Error('Port must be an integer from 0 to 65535.');
  const port = Number(raw);
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error('Port must be an integer from 0 to 65535.');
  return port;
}

export async function runCli(argv = process.argv.slice(2)): Promise<number> {
  try {
    const options = parseStudioArgs(argv);
    if (options.help) {
      process.stdout.write(HELP);
      return 0;
    }
    if (options.host && options.host !== '127.0.0.1') {
      process.stderr.write(`Studio binds 127.0.0.1 only. Refusing host "${options.host}".\n`);
      return 1;
    }
    const handle = await startStudio(options);
    if (options.json) {
      process.stdout.write(`${JSON.stringify({ url: handle.url, host: handle.host, port: handle.port, root: handle.root })}\n`);
    } else {
      process.stdout.write(`Sketchbook Studio ${handle.url}\n`);
    }
    const shutdown = (): void => {
      void handle.close().finally(() => {
        process.exit(0);
      });
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
    await new Promise(() => {});
    return 0;
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  }
}

function isMain(): boolean {
  try {
    return Boolean(process.argv[1]) && realpathSync(process.argv[1] ?? '') === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
}

if (isMain()) {
  runCli().then((code) => {
    process.exitCode = code;
  });
}
