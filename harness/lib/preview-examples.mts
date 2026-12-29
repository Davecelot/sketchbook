import { lstatSync, readdirSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseJson } from './files.mjs';
import { assertRegularContained, readRegularContained, writeRegularContained } from './generate-safe.mjs';
import { contractHasExamples, defaultExamples, fillContractExamples, type ContractLike, type PreviewExampleContext } from './preview-example-tree.mjs';

export type { ContractLike, PreviewExample, PreviewExampleNode, PreviewExampleContext } from './preview-example-tree.mjs';
export { contractHasExamples, defaultExamples, fillContractExamples };

export function illustrationAssets(root: string): string[] {
  const file = join(root, 'generated/illustration/registry.js');
  if (!existsSync(file)) return [];
  try {
    assertRegularContained(root, 'generated/illustration/registry.js', 'file');
    const text = readFileSync(file, 'utf8');
    return [...text.matchAll(/"((?:pictogram|spot)\/[a-z0-9-]+)"/g)].map((match) => match[1] ?? '').filter(Boolean);
  } catch {
    return [];
  }
}

export function exampleContext(root: string): PreviewExampleContext {
  return { assets: illustrationAssets(root) };
}

export function fillWorkspaceExamples(root: string, { dryRun = false, names = [] as string[] } = {}): { updated: string[]; skipped: string[] } {
  const dir = join(root, 'spec/components');
  const updated: string[] = [];
  const skipped: string[] = [];
  if (!existsSync(dir)) return { updated, skipped };
  assertRegularContained(root, 'spec/components', 'dir');
  const context = exampleContext(root);
  for (const name of readdirSync(dir).sort()) {
    if (names.length && !names.includes(name)) continue;
    const folder = `spec/components/${name}`;
    const folderPath = join(root, folder);
    if (!existsSync(folderPath)) continue;
    assertRegularContained(root, folder, 'dir');
    if (!lstatSync(folderPath).isDirectory()) continue;
    const rel = `${folder}/contract.json`;
    const file = join(root, rel);
    if (!existsSync(file)) continue;
    const contract = parseJson<ContractLike>(readRegularContained(root, rel));
    const next = fillContractExamples(contract, context);
    if (!next.changed) {
      skipped.push(rel);
      continue;
    }
    updated.push(rel);
    if (!dryRun) writeRegularContained(root, rel, JSON.stringify(next.contract, null, 2) + '\n');
  }
  return { updated, skipped };
}
