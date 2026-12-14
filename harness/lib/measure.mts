import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join, relative } from 'node:path';
import { SKIP_DIRS } from './files.mjs';

// Build outputs and dependencies are not what a command reports as changed; .git is copied for commands that read it.
const NOT_MEASURED = new Set([...SKIP_DIRS, 'site-dist']);

export type Snapshot = Map<string, string>;

export function snapshot(root: string): Snapshot {
  const files: Snapshot = new Map();
  const walk = (dir: string): void => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const abs = join(dir, e.name);
      if (e.isDirectory()) { if (!NOT_MEASURED.has(e.name)) walk(abs); continue; }
      const bytes = e.isSymbolicLink() ? readlinkSync(abs) : e.isFile() ? readFileSync(abs) : null;
      if (bytes !== null) files.set(relative(root, abs), createHash('sha1').update(bytes).digest('hex'));
    }
  };
  walk(root);
  return files;
}

export function changedBetween(before: Snapshot, after: Snapshot): string[] {
  const paths = new Set([...before.keys(), ...after.keys()]);
  return [...paths].filter((p) => before.get(p) !== after.get(p)).sort();
}

// Runs a mutation on a throwaway copy of the project and returns the files it changed there: the exact plan for
// --dry-run, whatever regeneration the command triggers. node_modules is linked, not copied.
export async function changedOnCopy(root: string, mutate: (copy: string) => Promise<void>): Promise<string[]> {
  const tmp = mkdtempSync(join(tmpdir(), 'sketchbook-dry-run-'));
  try {
    const copy = join(tmp, basename(root));
    cpSync(root, copy, { recursive: true, verbatimSymlinks: true, filter: (src) => src === root || !NOT_MEASURED.has(basename(src)) || basename(src) === '.git' });
    if (existsSync(join(root, 'node_modules'))) symlinkSync(join(root, 'node_modules'), join(copy, 'node_modules'), 'dir');
    const before = snapshot(copy);
    await mutate(copy);
    return changedBetween(before, snapshot(copy));
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
