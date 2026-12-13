import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { citedDecisions, decisionSeed } from '../harness/lib/decisions.mjs';

const root = process.cwd();
const cited = citedDecisions(root);
const seed = decisionSeed(await readFile(join(root, 'spec/decisions/DECISIONS.md'), 'utf8'), cited);
await writeFile(join(root, 'harness/templates/project/spec/decisions/DECISIONS.md'), seed);
console.log(`[build:decisions-seed] pinned ${cited.length} cited decision(s) -> harness/templates/project/spec/decisions/DECISIONS.md`);
