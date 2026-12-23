import { existsSync, lstatSync, readdirSync, readFileSync, readlinkSync, realpathSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { canonicalRoot, existingRealpath, isWithin } from '../../../../harness/plugin-core/paths.mjs';

export const MAX_FILE_BYTES = 1_048_576;
export const MAX_WALK_FILES = 2500;
export const MAX_WALK_DEPTH = 16;

const SKIP = new Set(['.git', 'node_modules', 'dist', 'storybook-static', 'site-dist', 'coverage', 'playwright-report']);

export function containedRealpath(root: string, target: string): string | null {
  const realRoot = canonicalRoot(root);
  const logical = resolve(realRoot, target);
  if (!isWithin(realRoot, logical)) return null;
  if (!existsSync(logical) && !existsSync(dirname(logical))) return null;
  try {
    const stat = lstatSync(logical);
    if (stat.isSymbolicLink()) {
      const raw = readlinkSync(logical);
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

export function readContainedFile(root: string, rel: string, maxBytes = MAX_FILE_BYTES): string | null {
  const realRoot = canonicalRoot(root);
  const physical = containedRealpath(realRoot, rel);
  if (!physical) return null;
  try {
    const stat = lstatSync(physical);
    if (!stat.isFile() || stat.size > maxBytes) return null;
    return readFileSync(physical, 'utf8');
  } catch {
    return null;
  }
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
        const raw = readlinkSync(full);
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
        if (targetStat.isFile()) {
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
      if (stat.isFile()) {
        const rel = relative(realRoot, full).replaceAll('\\', '/');
        if (!options.extensions || options.extensions.some((ext) => rel.endsWith(ext))) out.push(rel);
      }
    }
  };

  try {
    const startStat = lstatSync(start);
    if (startStat.isFile()) {
      const rel = relative(realRoot, start).replaceAll('\\', '/');
      return [rel];
    }
  } catch {
    return [];
  }
  visit(start, 0);
  return out;
}

export function lineOf(text: string, needle: string): number | null {
  const index = text.indexOf(needle);
  if (index < 0) return null;
  return text.slice(0, index).split('\n').length;
}
