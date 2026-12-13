// Evidence and lifecycle digests for a catalog unit, before the project's prefix and token renames are applied. R1
// compares against them as well as the project's own files: a mechanical rename (SB-0060) does not change the behavior
// the green run verified, while a real edit does (the unit no longer matches and R1 uses the project files).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { shippedUnitFile, readConfig } from '../commands/catalog.mjs';
import { rewrite } from '../commands/prefix.mjs';
import { readRenames, semanticPaths, unapplyRenames } from './renames.mjs';
import { contextFiles, implFiles, specOf, type RunInputs } from './evidence.mjs';
import { sha } from './plan-approval.mjs';
import type { ComponentContract } from '../../generated/types/contract.js';

export interface CatalogEvidence {
  contract: ComponentContract;
  /** The files as the catalog unit shipped them: renames undone, prefix `sb`. R1 compares a green run against these too. */
  runInputs: RunInputs;
  /** The project's current files, digested the way a recorded green run sees them (plain digests, no rewrite). */
  project: RunInputs;
}

const SB = 'sb';

// The rename and prefix context of one project, resolved once per run (not once per file).
export interface CatalogContext { prefix: string; renames: ReturnType<typeof readRenames>; paths: string[] }

export function catalogContext(root: string): CatalogContext {
  const renames = readRenames(root);
  return { prefix: readConfig(root).prefix ?? SB, renames, paths: renames.length ? semanticPaths(root) : [] };
}

interface Canonical { text: string; plain: string }

// One file as the evidence must see it. The project's *current* file is canonical: a real edit after the green run
// must fail the freshness gate, so it is read as it is (renames undone, prefix rewritten to `sb`). The frozen
// catalog blob is only a fallback for a file the project does not have. `plain` is the digest of the project file as
// a recorded green run digested it (`'absent'` when only the blob is there).
function canonical(ctx: CatalogContext, root: string, name: string, file: string): Canonical | null {
  try {
    const text = readFileSync(join(root, file), 'utf8');
    let canon = text;
    if (ctx.renames.length) canon = unapplyRenames(canon, ctx.renames, ctx.prefix, { file, paths: ctx.paths });
    return { text: rewrite(canon, ctx.prefix, SB).text, plain: sha(text) };
  } catch { /* the project does not have this file; the shipped blob may */ }
  const unit = shippedUnitFile(root, name, file, { renames: ctx.renames, paths: ctx.paths, prefix: SB });
  return unit === null ? null : { text: unit, plain: 'absent' };
}

// `null` means: no catalog unit, or a file (project or shipped) that cannot be read. A customized unit still has a
// catalog contract, but a file edited beyond the recorded renames no longer matches its shipped blob, so R1 compares
// both digests. One pass per component: each file is read once and digested twice (plain and canonical).
export function catalogEvidence(root: string, name: string): CatalogEvidence | null {
  const ctx = catalogContext(root);
  const contractText = canonical(ctx, root, name, `spec/components/${name}/contract.json`);
  if (!contractText) return null;
  const contract = JSON.parse(contractText.text) as ComponentContract;
  const spec = specOf(contract);
  if (!spec) return null;
  const impl = implFiles(root, name, contract);
  const context = contextFiles(root, name, contract, spec);
  const files = [...new Set([spec, ...impl, ...context])];
  const canonicalOf = new Map<string, string>();
  const plainOf = new Map<string, string>();
  for (const f of files) {
    const c = canonical(ctx, root, name, f);
    if (c === null) return null;
    canonicalOf.set(f, sha(c.text));
    plainOf.set(f, c.plain);
  }
  const runInputs: RunInputs = {
    spec: canonicalOf.get(spec) ?? '',
    impl: Object.fromEntries(impl.map((f) => [f, canonicalOf.get(f) ?? ''])),
    context: sha(JSON.stringify(context.map((f) => [f, canonicalOf.get(f) ?? '']))),
  };
  const project: RunInputs = {
    spec: plainOf.get(spec) ?? 'absent',
    impl: Object.fromEntries(impl.map((f) => [f, plainOf.get(f) ?? 'absent'])),
    context: sha(JSON.stringify(context.map((f) => [f, plainOf.get(f) ?? 'absent']))),
  };
  return { contract, runInputs, project };
}
