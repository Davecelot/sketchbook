import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { harnessPath, hashOf, readJsonSync } from './files.mjs';
import { unapplyRenames, type Rename } from './renames.mjs';
import { rewrite } from '../commands/prefix.mjs';

export const SB = 'sb';
const HASH_RE = /^[0-9a-f]{20}$/;

interface Manifest { prefix?: string; files: { path: string; hash: string }[] }
const manifestOf = (root: string, name: string): Manifest | null => readJsonSync<Manifest>(join(harnessPath(root, 'catalog'), name, 'manifest.json'));
const projectPrefix = (root: string): string | undefined => readJsonSync<{ prefix?: string }>(join(root, 'harness.config.json'))?.prefix ?? undefined;

export interface ShippedUnitOptions { renames?: Rename[]; paths?: string[]; prefix?: string }

// The blob is the shipped content only while it still hashes to its manifest entry; anything else is unknown, never a
// match.
export function shippedUnitFile(root: string, name: string, file: string, { renames = [], paths = [], prefix }: ShippedUnitOptions = {}): string | null {
  if (!/^[a-z0-9-]+$/.test(name) || file.split('/').some((part) => part === '' || part === '.' || part === '..')) return null;
  const manifest = manifestOf(root, name);
  const entry = Array.isArray(manifest?.files) ? manifest.files.find((f) => f.path === file) : undefined;
  if (!manifest || !entry || typeof entry.hash !== 'string' || !HASH_RE.test(entry.hash)) return null;
  try {
    const buf = readFileSync(join(harnessPath(root, 'catalog'), name, 'files', entry.hash));
    if (hashOf(buf) !== entry.hash) return null;
    let text = buf.toString('utf8');
    const from = manifest.prefix ?? prefix ?? SB;
    const to = prefix ?? from;
    if (renames.length) text = unapplyRenames(text, renames, from, { file, paths });
    return rewrite(text, from, to).text;
  } catch { return null; }
}

// sketchbook prefix never rewrites an evidence record (it is history), so a record installed before a prefix change
// still names the old prefix.
export const EVIDENCE_RECORD = /^spec\/components\/[^/]+\/evidence\.json$/;
export const sameRecord = (shipped: string, now: string, prefix: string): boolean => rewrite(shipped, prefix, SB).text === rewrite(now, prefix, SB).text;

// Whether the installed evidence is project-local work (its plan stays required) rather than the record the unit shipped.
export function shippedEvidenceDiffers(root: string, name: string): boolean {
  const file = `spec/components/${name}/evidence.json`;
  const prefix = projectPrefix(root);
  const shipped = shippedUnitFile(root, name, file, { prefix });
  if (shipped === null) return true;
  try {
    return !sameRecord(shipped, readFileSync(join(root, file), 'utf8'), prefix ?? SB);
  } catch { return true; }
}
