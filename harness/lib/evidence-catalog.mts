// Evidence and lifecycle digests for a catalog unit, before the project's prefix and token renames are applied. R1
// compares against them as well as the project's own files: a mechanical rename (SB-0060) does not change the behavior
// the green run verified, while a real edit does (the unit no longer matches and R1 uses the project files).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { catalogDir, manifestOf, readConfig } from '../commands/catalog.mjs';
import { rewrite } from '../commands/prefix.mjs';
import { readRenames, semanticPaths, unapplyRenames } from './renames.mjs';
import { contextFiles, digestFile, implFiles, sha, specOf, type RunInputs } from './evidence.mjs';
import type { ComponentContract } from '../../generated/types/contract.js';

export interface CatalogEvidence { contract: ComponentContract; runInputs: RunInputs }

const SB = 'sb';

// One file as the catalog unit said it: the shipped blob (already in the unit's prefix), or the current file with the
// recorded token renames undone and the project's prefix rewritten to `sb`.
function canonical(root: string, name: string, file: string): string | null {
  const m = manifestOf(root, name);
  const renames = readRenames(root);
  const entry = m?.files.find((f) => f.path === file);
  if (m && entry) {
    try {
      const unit = readFileSync(join(catalogDir(root), name, 'files', entry.hash), 'utf8');
      // A team project may carry the catalog as files (tests do), so a token rename can rewrite the unit too. Undo it
      // from both sides; a unit that is not rewritten is unchanged by the inverse.
      const undone = renames.length ? unapplyRenames(unit, renames, m.prefix, { file, paths: semanticPaths(root) }) : unit;
      return rewrite(undone, m.prefix, SB).text;
    } catch { return null; }
  }
  try {
    const prefix = readConfig(root).prefix ?? SB;
    let text = readFileSync(join(root, file), 'utf8');
    if (renames.length) text = unapplyRenames(text, renames, prefix, { file, paths: semanticPaths(root) });
    return rewrite(text, prefix, SB).text;
  } catch { return null; }
}

// `null` means: no catalog unit, or a shipped file is missing. A customized unit still has a catalog contract, but a
// file edited beyond the recorded renames no longer matches its shipped blob, so R1 compares that digest too.
export function catalogEvidence(root: string, name: string): CatalogEvidence | null {
  const contractText = canonical(root, name, `spec/components/${name}/contract.json`);
  if (!contractText) return null;
  const contract = JSON.parse(contractText) as ComponentContract;
  const spec = specOf(contract);
  if (!spec) return null;
  const specText = canonical(root, name, spec);
  if (!specText) return null;
  const specDigest = sha(specText);
  const impl: Record<string, string> = {};
  for (const f of implFiles(root, name, contract)) {
    const text = canonical(root, name, f);
    if (text === null) return null;
    impl[f] = sha(text);
  }
  const context = contextFiles(root, name, contract, spec);
  const digests: [string, string][] = [];
  for (const f of context) {
    const text = canonical(root, name, f);
    if (text === null) return null;
    digests.push([f, sha(text)]);
  }
  return { contract, runInputs: { spec: specDigest, impl, context: sha(JSON.stringify(digests)) } };
}
