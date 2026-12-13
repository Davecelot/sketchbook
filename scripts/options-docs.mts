import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { errorMessage } from '../harness/lib/files.mjs';
import { loadCatalog } from '../harness/standards/resolve.mjs';
import { REFERENCE_REGIONS, presetRegion, spliceRegion } from '../harness/lib/options-docs.mjs';

const root = process.cwd();
const dir = join(root, 'harness/templates/agent-catalog/foundations/references');
const catalog = loadCatalog();
const family = (name: string) => {
  const f = catalog[name];
  if (!f) throw new Error(`Unknown standards family "${name}". Known: ${Object.keys(catalog).join(', ')}.`);
  return f;
};

let changed = 0;
let missing = 0;

for (const [file, specs] of Object.entries(REFERENCE_REGIONS)) {
  const path = join(dir, file);
  let md: string;
  try { md = await readFile(path, 'utf8'); }
  catch (e) { console.error(`[options-docs] ${file}: ${errorMessage(e)}`); process.exitCode = 1; continue; }
  let next = md;
  for (const spec of specs) {
    const region = presetRegion(spec.families.map(family), spec);
    if (!region) { missing++; continue; }
    next = spliceRegion(next, spec, region);
  }
  if (next !== md) { await writeFile(path, next); changed++; }
}

if (missing) console.log(`[options-docs] ${missing} region(s) with no presets: nothing to write.`);
console.log(`[options-docs] ${changed} reference file(s) updated.`);
