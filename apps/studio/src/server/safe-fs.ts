import { closeSync, constants, existsSync, fstatSync, lstatSync, mkdirSync, openSync, readdirSync, readFileSync, readlinkSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { randomBytes } from 'node:crypto';
import { canonicalRoot, existingRealpath, isWithin } from '../../../../harness/plugin-core/paths.mjs';

export const MAX_FILE_BYTES = 1_048_576;
export const MAX_ASSET_BYTES = 16_777_216;
export const MAX_WALK_FILES = 2500;
export const MAX_WALK_DEPTH = 16;

const SKIP = new Set(['.git', 'node_modules', 'dist', 'storybook-static', 'site-dist', 'coverage', 'playwright-report']);
const OPEN_READ = constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0);

function rejectAbsoluteSegments(realRoot: string, logical: string): boolean {
  const rel = relative(realRoot, logical);
  if (!rel) return true;
  if (rel.startsWith('..') || isAbsolute(rel)) return false;
  let current = realRoot;
  for (const part of rel.split(/[\\/]/)) {
    if (!part || part === '.') continue;
    current = join(current, part);
    let stat;
    try {
      stat = lstatSync(current);
    } catch {
      return false;
    }
    if (!stat.isSymbolicLink()) continue;
    let raw: string;
    try {
      raw = readlinkSync(current);
    } catch {
      return false;
    }
    if (isAbsolute(raw)) return false;
  }
  return true;
}

export function containedRealpath(root: string, target: string): string | null {
  const realRoot = canonicalRoot(root);
  const logical = resolve(realRoot, target);
  if (!isWithin(realRoot, logical)) return null;
  if (!existsSync(logical) && !existsSync(dirname(logical))) return null;
  if (!rejectAbsoluteSegments(realRoot, logical)) return null;
  try {
    const stat = lstatSync(logical);
    if (stat.isSymbolicLink()) {
      let raw: string;
      try {
        raw = readlinkSync(logical);
      } catch {
        return null;
      }
      if (isAbsolute(raw)) return null;
      const resolved = resolve(dirname(logical), raw);
      let physical: string;
      try {
        physical = realpathSync(logical);
      } catch {
        return null;
      }
      if (!isWithin(realRoot, physical) || !isWithin(realRoot, existingRealpath(resolved))) return null;
      return physical;
    }
    const physical = realpathSync(logical);
    if (!isWithin(realRoot, physical)) return null;
    return physical;
  } catch {
    return null;
  }
}

export function readContainedBytes(root: string, rel: string, maxBytes = MAX_FILE_BYTES): Buffer | null {
  const realRoot = canonicalRoot(root);
  const physical = containedRealpath(realRoot, rel);
  if (!physical) return null;
  let fd: number | undefined;
  try {
    fd = openSync(physical, OPEN_READ);
    const stat = fstatSync(fd);
    if (!stat.isFile()) return null;
    if (stat.nlink > 1 || stat.size > maxBytes) return null;
    return readFileSync(fd);
  } catch {
    return null;
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

export function readContainedFile(root: string, rel: string, maxBytes = MAX_FILE_BYTES): string | null {
  const bytes = readContainedBytes(root, rel, maxBytes);
  return bytes ? bytes.toString('utf8') : null;
}

export function walkContainedFiles(
  root: string,
  startRel: string,
  options: { maxFiles?: number; maxDepth?: number; extensions?: string[]; skip?: Set<string> } = {},
): string[] {
  const realRoot = canonicalRoot(root);
  const start = containedRealpath(realRoot, startRel) ?? (startRel === '.' || startRel === '' ? realRoot : null);
  if (!start) return [];
  const maxFiles = options.maxFiles ?? MAX_WALK_FILES;
  const maxDepth = options.maxDepth ?? MAX_WALK_DEPTH;
  const skip = options.skip ?? SKIP;
  const out: string[] = [];

  const visit = (dir: string, depth: number): void => {
    if (out.length >= maxFiles || depth > maxDepth) return;
    let entries: string[];
    try {
      entries = readdirSync(dir).sort((a, b) => a.localeCompare(b));
    } catch {
      return;
    }
    for (const entry of entries) {
      if (out.length >= maxFiles) return;
      if (skip.has(entry)) continue;
      const full = join(dir, entry);
      let stat;
      try {
        stat = lstatSync(full);
      } catch {
        continue;
      }
      if (stat.isSymbolicLink()) {
        let raw: string;
        try {
          raw = readlinkSync(full);
        } catch {
          continue;
        }
        if (isAbsolute(raw)) continue;
        let physical: string;
        try {
          physical = realpathSync(full);
        } catch {
          continue;
        }
        if (!isWithin(realRoot, physical)) continue;
        let targetStat;
        try {
          targetStat = lstatSync(physical);
        } catch {
          continue;
        }
        if (targetStat.isDirectory()) continue;
        if (targetStat.isFile() && targetStat.nlink <= 1) {
          const rel = relative(realRoot, full).replaceAll('\\', '/');
          if (!options.extensions || options.extensions.some((ext) => rel.endsWith(ext))) out.push(rel);
        }
        continue;
      }
      if (stat.isDirectory()) {
        const physical = containedRealpath(realRoot, relative(realRoot, full));
        if (!physical) continue;
        visit(physical, depth + 1);
        continue;
      }
      if (stat.isFile() && stat.nlink <= 1) {
        const rel = relative(realRoot, full).replaceAll('\\', '/');
        if (!options.extensions || options.extensions.some((ext) => rel.endsWith(ext))) out.push(rel);
      }
    }
  };

  try {
    const startStat = lstatSync(start);
    if (startStat.isFile()) {
      if (startStat.nlink > 1) return [];
      const rel = relative(realRoot, start).replaceAll('\\', '/');
      return [rel];
    }
  } catch {
    return [];
  }
  visit(start, 0);
  return out;
}

export function writeContainedFile(root: string, rel: string, text: string, maxBytes = MAX_FILE_BYTES): boolean {
  if (Buffer.byteLength(text, 'utf8') > maxBytes) return false;
  const realRoot = canonicalRoot(root);
  const logical = resolve(realRoot, rel);
  if (!isWithin(realRoot, logical)) return false;
  if (!rejectAbsoluteSegments(realRoot, dirname(logical))) return false;
  const parent = containedRealpath(realRoot, relative(realRoot, dirname(logical)) || '.');
  if (!parent) return false;
  try {
    const existing = lstatSync(logical);
    if (existing.isSymbolicLink() || !existing.isFile() || existing.nlink > 1) return false;
    const physical = containedRealpath(realRoot, rel);
    if (!physical) return false;
  } catch {
    try {
      mkdirSync(parent, { recursive: true });
    } catch {
      return false;
    }
  }
  const tmp = join(parent, `.studio-${randomBytes(8).toString('hex')}.tmp`);
  try {
    writeFileSync(tmp, text, { encoding: 'utf8', flag: 'wx' });
    const tmpStat = lstatSync(tmp);
    if (!tmpStat.isFile() || tmpStat.nlink > 1) {
      unlinkSync(tmp);
      return false;
    }
    renameSync(tmp, logical);
    const written = lstatSync(logical);
    if (written.isSymbolicLink() || !written.isFile() || written.nlink > 1) return false;
    const physical = realpathSync(logical);
    return isWithin(realRoot, physical);
  } catch {
    try {
      unlinkSync(tmp);
    } catch (error) {
      void error;
    }
    return false;
  }
}

export function lineOf(text: string, needle: string): number | null {
  const index = text.indexOf(needle);
  if (index < 0) return null;
  return text.slice(0, index).split('\n').length;
}
