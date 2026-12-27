import { lstatSync, readdirSync, readlinkSync, realpathSync } from 'node:fs';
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
