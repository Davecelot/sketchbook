import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { KIND, MARKER_LABELS, contractRegions } from '../lib/contract-docs.mjs';
import { regionIssue } from '../lib/doc-regions.mjs';

import type { CheckContext, CheckIssue, CheckResult } from './types.mjs';

export const id = 'C6';
export const title = 'Contract markdown generated regions match contract.json';

const FIX = 'Run sketchbook generate (it rewrites the region between contract-doc:generated markers); change contract.json, not the table.';

// Outside the catalog's source repo a contract.md without markers is team-owned and skipped.
export async function run({ root, all, config }: CheckContext): Promise<CheckResult> {
  const errors: CheckIssue[] = [];
  const source = config.catalog?.source === true;
  for (const { name, contract } of all.contracts) {
    if (!contract?.component) continue;
    const file = `spec/components/${name}/contract.md`;
    let md: string;
    try { md = await readFile(join(root, file), 'utf8'); }
    catch {
      if (source) errors.push({ file, msg: 'missing contract.md', fix: 'Write the contract narrative, then run sketchbook generate.' });
      continue;
    }
    const regions = contractRegions(contract);
    for (const label of MARKER_LABELS) {
      const region = regions[label];
      const msg = region && regionIssue(md, KIND, label, region, { from: 'contract.json', adopt: source });
      if (msg) errors.push({ file, msg, fix: FIX });
    }
  }
  return { errors };
}
