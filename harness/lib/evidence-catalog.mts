// A green run recorded before a mechanical rename (SB-0060) digests the files as they were: R1 also compares it
// against the project's current files with the recorded token renames undone and the prefix spelled `sb`.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { rewrite } from '../commands/prefix.mjs';
import { readRenames, semanticPaths, unapplyRenames } from './renames.mjs';
import { contextFiles, implFiles, specOf, type RunInputs } from './evidence.mjs';
import { sha } from './plan-approval.mjs';
import { SB } from './shipped-unit.mjs';
import type { ComponentContract } from '../../generated/types/contract.js';

export interface CatalogEvidence { contract: ComponentContract; runInputs: RunInputs }

export interface CatalogContext { prefix: string; renames: ReturnType<typeof readRenames>; paths: string[] }

export function catalogContext(root: string, prefix: string = SB): CatalogContext {
  const renames = readRenames(root);
  return { prefix, renames, paths: renames.length ? semanticPaths(root) : [] };
}

// SB-0171: only the project's current file counts. A missing file digests as `absent`, like a recorded run sees it, so
// it can never match a green run that had the file.
function canonical(ctx: CatalogContext, root: string, file: string): string | null {
  let text: string;
  try { text = readFileSync(join(root, file), 'utf8'); } catch { return null; }
  if (ctx.renames.length) text = unapplyRenames(text, ctx.renames, ctx.prefix, { file, paths: ctx.paths });
  return rewrite(text, ctx.prefix, SB).text;
}

export function catalogEvidence(root: string, name: string, ctx: CatalogContext = catalogContext(root)): CatalogEvidence | null {
  const contractText = canonical(ctx, root, `spec/components/${name}/contract.json`);
  if (!contractText) return null;
  const contract = JSON.parse(contractText) as ComponentContract;
  const spec = specOf(contract);
  if (!spec) return null;
  const digest = (f: string): string => { const text = canonical(ctx, root, f); return text === null ? 'absent' : sha(text); };
  const impl = implFiles(root, name, contract);
  const context = contextFiles(root, name, contract, spec);
  return {
    contract,
    runInputs: { spec: digest(spec), impl: Object.fromEntries(impl.map((f) => [f, digest(f)])), context: sha(JSON.stringify(context.map((f) => [f, digest(f)]))) },
  };
}
