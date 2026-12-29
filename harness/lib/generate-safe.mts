import { lstatSync, readdirSync, readFileSync, readlinkSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { canonicalRoot, existingRealpath, isWithin } from '../plugin-core/paths.mjs';

const SKIP = new Set(['.git', 'node_modules', 'dist', 'storybook-static', 'site-dist', 'coverage', 'playwright-report', '.tmp']);

export class GenerateSafetyError extends Error {
  readonly code = 'SKETCHBOOK_GENERATE_UNSAFE';
  constructor(message: string) {
    super(message);
  }
}

function rejectAbsoluteSegments(realRoot: string, logical: string): void {
  const rel = relative(realRoot, logical);
  if (!rel) return;
  if (rel.startsWith('..') || isAbsolute(rel)) {
    throw new GenerateSafetyError(`Generate path escapes the workspace: ${rel || logical}`);
  }
  let current = realRoot;
  for (const part of rel.split(/[\\/]/)) {
    if (!part || part === '.') continue;
    current = join(current, part);
    let stat;
    try {
      stat = lstatSync(current);
    } catch {
      return;
    }
    if (!stat.isSymbolicLink()) continue;
    let raw: string;
    try {
      raw = readlinkSync(current);
    } catch {
      throw new GenerateSafetyError(`Generate cannot read symlink: ${relative(realRoot, current)}`);
    }
    if (isAbsolute(raw)) {
      throw new GenerateSafetyError(`Absolute symlink is not allowed: ${relative(realRoot, current)}`);
    }
  }
}

function inspectPath(realRoot: string, logical: string): void {
  if (!isWithin(realRoot, logical)) {
    throw new GenerateSafetyError(`Generate path escapes the workspace: ${logical}`);
  }
  rejectAbsoluteSegments(realRoot, logical);
  let stat;
  try {
    stat = lstatSync(logical);
  } catch {
    return;
  }
  if (stat.isSymbolicLink()) {
    let raw: string;
    try {
      raw = readlinkSync(logical);
    } catch {
      throw new GenerateSafetyError(`Generate cannot read symlink: ${relative(realRoot, logical)}`);
    }
    if (isAbsolute(raw)) {
      throw new GenerateSafetyError(`Absolute symlink is not allowed: ${relative(realRoot, logical)}`);
    }
    const resolved = resolve(dirname(logical), raw);
    let physical: string;
    try {
      physical = realpathSync(logical);
    } catch {
      physical = existingRealpath(resolved);
    }
    if (!isWithin(realRoot, physical) || !isWithin(realRoot, existingRealpath(resolved))) {
      throw new GenerateSafetyError(`Symlink escapes the workspace: ${relative(realRoot, logical)}`);
    }
    return;
  }
  if (stat.isFile() && stat.nlink > 1) {
    throw new GenerateSafetyError(`Hard-linked file is not allowed: ${relative(realRoot, logical)}`);
  }
  if (!stat.isDirectory()) return;
  let entries: string[];
  try {
    entries = readdirSync(logical);
  } catch {
    return;
  }
  for (const entry of entries) {
    if (SKIP.has(entry)) continue;
    inspectPath(realRoot, join(logical, entry));
  }
}

export function assertGenerateSafe(root: string): void {
  const realRoot = canonicalRoot(root);
  inspectPath(realRoot, realRoot);
}

function fail(message: string): never {
  throw Object.assign(new GenerateSafetyError(message), { fix: 'Replace the link with a regular file or folder inside the workspace, then run the command again.' });
}

export function assertRegularContained(root: string, rel: string, expect: 'file' | 'dir'): string {
  const realRoot = canonicalRoot(root);
  const logical = resolve(realRoot, rel);
  if (!isWithin(realRoot, logical)) fail(`Path escapes the workspace: ${rel}`);
  const parts = relative(realRoot, logical).split(/[\\/]/).filter((part) => part && part !== '.');
  let current = realRoot;
  for (const part of parts) {
    if (part === '..') fail(`Path escapes the workspace: ${rel}`);
    current = join(current, part);
    let stat;
    try {
      stat = lstatSync(current);
    } catch {
      fail(`Missing path: ${relative(realRoot, current)}`);
    }
    if (stat.isSymbolicLink()) fail(`Symlink is not allowed: ${relative(realRoot, current)}`);
    if (stat.isFile() && stat.nlink > 1) fail(`Hard-linked file is not allowed: ${relative(realRoot, current)}`);
  }
  const stat = lstatSync(logical);
  if (expect === 'file' && !stat.isFile()) fail(`Expected a regular file: ${rel}`);
  if (expect === 'dir' && !stat.isDirectory()) fail(`Expected a regular folder: ${rel}`);
  const physical = realpathSync(logical);
  if (!isWithin(realRoot, physical)) fail(`Path escapes the workspace: ${rel}`);
  return physical;
}

export function readRegularContained(root: string, rel: string): string {
  return readFileSync(assertRegularContained(root, rel, 'file'), 'utf8');
}

export function writeRegularContained(root: string, rel: string, text: string): void {
  const realRoot = canonicalRoot(root);
  const logical = resolve(realRoot, rel);
  assertRegularContained(root, relative(realRoot, dirname(logical)).replaceAll('\\', '/') || '.', 'dir');
  try {
    assertRegularContained(root, rel, 'file');
  } catch (error) {
    if (!(error instanceof GenerateSafetyError) || !String(error.message).startsWith('Missing path:')) throw error;
  }
  const parent = dirname(logical);
  const tmp = join(parent, `.sketchbook-${randomBytes(8).toString('hex')}.tmp`);
  try {
    writeFileSync(tmp, text, { encoding: 'utf8', flag: 'wx' });
    const tmpStat = lstatSync(tmp);
    if (!tmpStat.isFile() || tmpStat.nlink > 1) fail(`Temporary write is not a regular file: ${rel}`);
    renameSync(tmp, logical);
    assertRegularContained(root, rel, 'file');
  } catch (error) {
    try {
      unlinkSync(tmp);
    } catch {
      void 0;
    }
    throw error;
  }
}
