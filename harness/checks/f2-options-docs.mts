import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { KIND, REFERENCES_DIR, REFERENCE_REGIONS, catalogAt, presetRegion } from '../lib/options-docs.mjs';
import { regionIssue } from '../lib/doc-regions.mjs';

import type { CheckContext, CheckIssue, CheckResult } from './types.mjs';

export const id = 'F2';
export const title = 'Foundation reference Options tables match the standards catalog';

const FIX = 'Run npm run build:docs, or fix harness/standards.';

// The guides and the standards they render ship from the catalog's source repo (the C6 and H4 gate). A project made
// by init keeps catalog.source, but its harness lives in node_modules, so it also needs the standards here.
export async function run({ root, config }: CheckContext): Promise<CheckResult> {
  if (config.catalog?.source !== true || !existsSync(join(root, 'harness/standards'))) return { errors: [], info: ['not the catalog source repo: the foundations reference guides ship from there'] };
  const errors: CheckIssue[] = [];
  const catalog = catalogAt(root);
  for (const [name, specs] of Object.entries(REFERENCE_REGIONS)) {
    const file = `${REFERENCES_DIR}/${name}`;
    let md: string;
    try { md = await readFile(join(root, file), 'utf8'); }
    catch { errors.push({ file, msg: 'reference guide listed in REFERENCE_REGIONS is missing', fix: 'Restore the guide, or drop it from REFERENCE_REGIONS in harness/lib/options-docs.mts.' }); continue; }
    for (const spec of specs) {
      const unknown = spec.families.filter((n) => !catalog[n]);
      if (unknown.length) { errors.push({ file, msg: `unknown standards famil${unknown.length === 1 ? 'y' : 'ies'}: ${unknown.join(', ')}`, fix: 'Fix REFERENCE_REGIONS in harness/lib/options-docs.mts.' }); continue; }
      const region = presetRegion(spec.families.map((n) => catalog[n]!), spec);
      const msg = region && regionIssue(md, KIND, spec.label, region, { from: 'harness/standards', adopt: true });
      if (msg) errors.push({ file, msg, fix: FIX });
    }
  }
  return { errors };
}
