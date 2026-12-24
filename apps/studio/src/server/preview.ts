import { createHash } from 'node:crypto';
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  realpathSync,
  rmSync,
  symlinkSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { resolveEngine } from '../../../../harness/plugin-core/engine.mjs';
import { isProtectedPath } from '../../../../harness/plugin-core/guards.mjs';
import { canonicalRoot, existingRealpath, isWithin, resolveInside } from '../../../../harness/plugin-core/paths.mjs';
import {
  createPreviewRecord,
  fingerprintOperation,
  fingerprintText,
  getPreview,
  operationIdentity,
  stableStringify,
  StalePreviewError,
  type PreviewRecord,
} from '../../../../harness/plugin-core/preview.mjs';
import type { Envelope } from '../../../../harness/plugin-core/envelope.mjs';
import { parseStudioCommand, type ParsedCommand } from './allowlist.js';
import { runStudioCommand } from './spawn.js';

const SKIP = new Set(['.git', 'node_modules', 'dist', 'storybook-static', 'site-dist', 'coverage', 'playwright-report']);

export interface DiffLine {
  file: string;
  kind: 'file' | 'add' | 'del' | 'ctx';
  text: string;
}

export interface PreviewResult {
  operationId: string;
  fingerprint: string;
  summary: string;
  files: string[];
  additions: number;
  deletions: number;
  diff: DiffLine[];
}

export interface StudioPreviewRecord extends PreviewRecord {
  workspaceHash: string;
}

function hashFile(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}

export function assertSafeSymlinks(root: string, dir = root): void {
  const realRoot = canonicalRoot(root);
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir)) {
    if (SKIP.has(entry)) continue;
    const full = join(dir, entry);
    const stat = lstatSync(full);
    if (stat.isSymbolicLink()) {
      const raw = readlinkSync(full);
      if (isAbsolute(raw)) {
        throw Object.assign(new Error(`Absolute symlink is not allowed: ${relative(realRoot, full) || entry}`), { status: 400 });
      }
      const resolved = resolve(dirname(full), raw);
      let physical: string;
      try {
        physical = realpathSync(full);
      } catch {
        physical = existingRealpath(resolved);
      }
      if (!isWithin(realRoot, physical) || !isWithin(realRoot, existingRealpath(resolved))) {
        throw Object.assign(new Error(`Symlink escapes the workspace: ${relative(realRoot, full) || entry}`), { status: 400 });
      }
      continue;
    }
    if (stat.isDirectory()) {
      assertSafeSymlinks(realRoot, full);
      continue;
    }
    if (stat.isFile() && stat.nlink > 1) {
      throw Object.assign(new Error(`Hard-linked file is not allowed: ${relative(realRoot, full) || entry}`), { status: 400 });
    }
  }
}

function walkEntries(root: string, dir = root, out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    if (SKIP.has(entry)) continue;
    const full = join(dir, entry);
    const stat = lstatSync(full);
    if (stat.isSymbolicLink() || stat.isFile()) out.push(relative(root, full));
    else if (stat.isDirectory()) walkEntries(root, full, out);
  }
  return out;
}

export function snapshotWorkspace(root: string): Map<string, string> {
  const real = canonicalRoot(root);
  const map = new Map<string, string>();
  for (const file of walkEntries(real)) {
    const full = join(real, file);
    try {
      const stat = lstatSync(full);
      if (stat.isSymbolicLink()) map.set(file.replaceAll('\\', '/'), `symlink:${readlinkSync(full)}`);
      else map.set(file.replaceAll('\\', '/'), hashFile(full));
    } catch {
      map.set(file.replaceAll('\\', '/'), 'unreadable');
    }
  }
  return map;
}

export function hashWorkspace(root: string): string {
  const snap = snapshotWorkspace(root);
  return fingerprintText(stableStringify(Object.fromEntries([...snap.entries()].sort(([a], [b]) => a.localeCompare(b)))));
}

function copyWorkspace(root: string): string {
  assertSafeSymlinks(root);
  const dest = mkdtempSync(join(tmpdir(), 'sketchbook-studio-'));
  try {
    cpSync(root, dest, {
      recursive: true,
      verbatimSymlinks: true,
      filter: (source) => {
        const rel = relative(root, source);
        if (!rel) return true;
        return !rel.split(/[\\/]/).some((part) => SKIP.has(part));
      },
    });
    const modules = join(root, 'node_modules');
    if (existsSync(modules)) symlinkSync(modules, join(dest, 'node_modules'));
    return dest;
  } catch (error) {
    rmSync(dest, { recursive: true, force: true });
    throw error;
  }
}

function unifiedDiff(before: string, after: string, file: string): { lines: DiffLine[]; additions: number; deletions: number } {
  const a = before.split('\n');
  const b = after.split('\n');
  const lines: DiffLine[] = [{ file, kind: 'file', text: file }];
  let additions = 0;
  let deletions = 0;
  if (before === after) return { lines, additions, deletions };
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      i += 1;
      j += 1;
      continue;
    }
    if (j < b.length && (i >= a.length || !a.slice(i, i + 8).includes(b[j] ?? ''))) {
      lines.push({ file, kind: 'add', text: b[j] ?? '' });
      additions += 1;
      j += 1;
      continue;
    }
    if (i < a.length) {
      lines.push({ file, kind: 'del', text: a[i] ?? '' });
      deletions += 1;
      i += 1;
    }
  }
  return { lines: lines.slice(0, 400), additions, deletions };
}

function readMaybe(root: string, file: string): string {
  const path = join(root, file);
  try {
    const stat = lstatSync(path);
    if (stat.isSymbolicLink()) return `symlink:${readlinkSync(path)}`;
    if (!stat.isFile()) return '';
    return readFileSync(path, 'utf8');
  } catch {
    return '';
  }
}

async function planOnCopy(root: string, parsed: ParsedCommand): Promise<{ envelope: Envelope; files: string[]; diff: DiffLine[]; additions: number; deletions: number }> {
  let copy: string | undefined;
  try {
    copy = copyWorkspace(root);
    const before = snapshotWorkspace(copy);
    const result = await runStudioCommand(copy, parsed, { signal: new AbortController().signal, timeoutMs: 180_000, dryRun: false });
    const after = snapshotWorkspace(copy);
    const files = [...new Set([...before.keys(), ...after.keys()])].filter((file) => before.get(file) !== after.get(file)).sort();
    const diff: DiffLine[] = [];
    let additions = 0;
    let deletions = 0;
    for (const file of files) {
      const piece = unifiedDiff(readMaybe(root, file), readMaybe(copy, file), file);
      diff.push(...piece.lines);
      additions += piece.additions;
      deletions += piece.deletions;
    }
    const envelope: Envelope = result.envelope ?? {
      ok: result.exitCode === 0 || result.exitCode === 2,
      command: parsed.command,
      changed: files,
      warnings: [],
      errors: result.exitCode && result.exitCode !== 0 && result.exitCode !== 2 ? [{ file: null, msg: result.stderr || result.stdout || 'preview failed', fix: null }] : [],
      next: null,
      data: { files },
    };
    envelope.changed = files;
    return { envelope, files, diff, additions, deletions };
  } finally {
    if (copy) rmSync(copy, { recursive: true, force: true });
  }
}

async function planAddDryRun(root: string, parsed: ParsedCommand): Promise<{ envelope: Envelope; files: string[]; diff: DiffLine[]; additions: number; deletions: number }> {
  assertSafeSymlinks(root);
  const result = await runStudioCommand(root, parsed, { signal: new AbortController().signal, timeoutMs: 180_000, dryRun: true });
  if (!result.envelope) {
    throw new Error(result.stderr || result.stdout || 'add --dry-run failed');
  }
  const files = result.envelope.changed ?? [];
  const diff: DiffLine[] = [];
  for (const file of files) {
    diff.push({ file, kind: 'file', text: file });
    diff.push({ file, kind: 'add', text: `add ${file}` });
  }
  return {
    envelope: result.envelope,
    files,
    diff,
    additions: files.length,
    deletions: 0,
  };
}

function identityFor(root: string, parsed: ParsedCommand, dryRun: boolean) {
  return operationIdentity(
    { root: canonicalRoot(root), command: parsed.command, args: parsed.args, options: parsed.options },
    resolveEngine(root),
    dryRun,
  );
}

export async function createPreview(root: string, input: { command?: unknown; args?: unknown; options?: unknown }): Promise<PreviewResult> {
  const real = canonicalRoot(root);
  assertSafeSymlinks(real);
  const parsed = parseStudioCommand(real, input);
  if (!parsed.write) throw Object.assign(new Error('Preview is only for generate and add.'), { status: 400 });
  const workspaceHash = hashWorkspace(real);
  const plan = parsed.command === 'add' ? await planAddDryRun(real, parsed) : await planOnCopy(real, parsed);
  if (plan.envelope.errors?.length) throw Object.assign(new Error(plan.envelope.errors[0]?.msg ?? 'Preview failed'), { status: 400 });
  const identity = identityFor(real, parsed, true);
  const fingerprint = fingerprintOperation(identity, { ...plan.envelope, data: { ...(plan.envelope.data as object | undefined), workspaceHash } });
  const record = createPreviewRecord(identity, plan.envelope, fingerprint) as StudioPreviewRecord;
  record.workspaceHash = workspaceHash;
  const fileCount = plan.files.length;
  return {
    operationId: record.id,
    fingerprint: record.fingerprint,
    summary: `Apply ${plan.additions + plan.deletions} changes to ${fileCount} files?`,
    files: plan.files,
    additions: plan.additions,
    deletions: plan.deletions,
    diff: plan.diff,
  };
}

export async function confirmPreview(
  root: string,
  input: { operationId?: unknown; fingerprint?: unknown; confirm?: unknown },
): Promise<{ parsed: ParsedCommand; record: StudioPreviewRecord }> {
  if (input.confirm !== true) throw Object.assign(new Error('Apply requires confirm: true.'), { status: 400 });
  if (typeof input.operationId !== 'string' || typeof input.fingerprint !== 'string') {
    throw Object.assign(new Error('Apply requires operationId and fingerprint.'), { status: 400 });
  }
  const record = getPreview(input.operationId) as StudioPreviewRecord | undefined;
  if (!record) throw Object.assign(new Error('Unknown preview.'), { status: 404 });
  const real = canonicalRoot(root);
  if (canonicalRoot(record.identity.root) !== real) {
    throw Object.assign(new Error('Preview belongs to a different workspace.'), { status: 409 });
  }
  if (record.status !== 'pending') {
    throw Object.assign(new Error('Preview is no longer pending.'), { status: 409 });
  }
  record.status = 'applying';
  try {
    if (record.fingerprint !== input.fingerprint) throw new StalePreviewError('Preview fingerprint does not match.');
    if (hashWorkspace(real) !== record.workspaceHash) throw new StalePreviewError('The workspace changed since this preview.');
    const parsed = parseStudioCommand(real, {
      command: record.identity.command,
      args: record.identity.args,
      options: record.identity.options,
    });
    const fresh = parsed.command === 'add' ? await planAddDryRun(real, parsed) : await planOnCopy(real, parsed);
    const identity = identityFor(real, parsed, true);
    const fingerprint = fingerprintOperation(identity, { ...fresh.envelope, data: { ...(fresh.envelope.data as object | undefined), workspaceHash: record.workspaceHash } });
    if (fingerprint !== record.fingerprint) throw new StalePreviewError('The workspace changed since this preview.');
    if (hashWorkspace(real) !== record.workspaceHash) throw new StalePreviewError('The workspace changed since this preview.');
    for (const file of fresh.files) {
      const target = resolveInside(real, file);
      if (!isWithin(real, target)) throw Object.assign(new Error(`Path escapes the workspace: ${file}`), { status: 400 });
      if (isProtectedPath(real, target) && parsed.command !== 'generate' && parsed.command !== 'add') {
        throw Object.assign(new Error(`Refusing to write protected path ${file}`), { status: 403 });
      }
      if (isProtectedPath(real, target) && parsed.command === 'add' && !file.startsWith('spec/') && !file.startsWith('src/') && !file.startsWith('generated/') && file !== 'src/index.ts') {
        throw Object.assign(new Error(`Refusing to write protected path ${file}`), { status: 403 });
      }
    }
    return { parsed, record };
  } catch (error) {
    record.status = 'failed';
    throw error;
  }
}

export function finishPreview(record: PreviewRecord, ok: boolean): void {
  record.status = ok ? 'applied' : 'failed';
}

export { StalePreviewError };
