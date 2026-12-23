import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = join(ROOT, 'harness', 'plugin-core');
const TARGETS = [
  join(ROOT, 'plugins', 'opencode', 'src', 'core'),
  join(ROOT, 'plugins', 'agent', 'src', 'core'),
];

const files = readdirSync(SOURCE).filter((name) => name.endsWith('.mts') && !name.endsWith('.d.mts'));

for (const target of TARGETS) {
  rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });
  for (const file of files) {
    const text = readFileSync(join(SOURCE, file), 'utf8').replaceAll(/from (['"])(\.[^'"]+)\.mjs\1/g, 'from $1$2.js$1');
    writeFileSync(join(target, file.replace(/\.mts$/, '.ts')), text);
  }
}
