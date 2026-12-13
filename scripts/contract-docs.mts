import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseJson } from '../harness/lib/files.mjs';
import { refreshContractDocs } from '../harness/lib/contract-docs.mjs';

const root = process.cwd();
const config = parseJson<{ catalog?: { source?: boolean } }>(await readFile(join(root, 'harness.config.json'), 'utf8'));
const { changed, unadopted } = await refreshContractDocs(root, { source: config.catalog?.source === true });
if (unadopted) console.log(`[contract-docs] ${unadopted} region(s) not adopted: contract.md files without markers are team-owned outside the catalog's source repo.`);
console.log(`[contract-docs] ${changed.length} contract.md file(s) updated.`);
