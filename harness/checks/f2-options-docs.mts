import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { loadCatalog } from '../standards/resolve.mjs';
import { REFERENCE_REGIONS, extractRegion, presetRegion } from '../lib/options-docs.mjs';

import type { CheckContext, CheckIssue, CheckResult } from './types.mjs';

export const id = 'F2';
export const title = 'Foundation reference Options tables match the standards catalog';

const DIR = 'harness/templates/agent-catalog/foundations/references';
const FIX = 'Run npm run options-docs, or fix harness/standards.';

export async function run({ root }: CheckContext): Promise<CheckResult> {
  if (!existsSync(join(root, DIR))) return { errors: [], info: ['no foundations reference guides here: nothing to check'] };
  const errors: CheckIssue[] = [];
  const catalog = loadCatalog();
  for (const [name, specs] of Object.entries(REFERENCE_REGIONS)) {
    const file = `${DIR}/${name}`;
    let md: string;
    try { md = await readFile(join(root, file), 'utf8'); }
    catch { errors.push({ file, msg: 'reference guide listed in REFERENCE_REGIONS is missing', fix: 'Restore the guide, or drop it from REFERENCE_REGIONS in harness/lib/options-docs.mts.' }); continue; }
    for (const spec of specs) {
      const unknown = spec.families.filter((n) => !catalog[n]);
      if (unknown.length) { errors.push({ file, msg: `unknown standards famil${unknown.length === 1 ? 'y' : 'ies'}: ${unknown.join(', ')}`, fix: 'Fix REFERENCE_REGIONS in harness/lib/options-docs.mts.' }); continue; }
      const region = presetRegion(spec.families.map((n) => catalog[n]!), spec);
      if (!region) continue;
      const found = extractRegion(md, spec.label);
      if (found === null) errors.push({ file, msg: `${spec.label} Options section is not generated from the standards catalog`, fix: FIX });
      else if (found === '') errors.push({ file, msg: `unmatched or duplicated options-doc:generated:${spec.label} markers`, fix: FIX });
      else if (found !== region.trim()) errors.push({ file, msg: `generated ${spec.label} region differs from harness/standards`, fix: FIX });
    }
  }
  return { errors };
}
