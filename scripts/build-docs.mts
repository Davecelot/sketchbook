import { readFile, writeFile } from 'node:fs/promises';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { errorMessage, isMain, parseJson } from '../harness/lib/files.mjs';
import { PROFILE_FILES, type AgentProfile } from '../harness/lib/agent-config.mjs';
import { DEFAULT_STARTER } from '../harness/commands/start.mjs';
import { block, mdTable, replaceRegion } from '../harness/lib/doc-regions.mjs';
import { citedDecisions, decisionSeed } from '../harness/lib/decisions.mjs';
import { refreshContractDocs } from '../harness/lib/contract-docs.mjs';
import { optionsDocFiles } from '../harness/lib/options-docs.mjs';

const KIND = 'docs';
const SEED = 'harness/templates/project/spec/decisions/DECISIONS.md';

const table = (head: string[], rows: string[][]): string => mdTable(head, rows) ?? '';

// The staged Claude layer stays hand-written prose (its own paragraph below the table).
const agentTable = (): string => `${table(['`--agent` profile', 'Profile-specific project files'],
  (Object.keys(PROFILE_FILES) as AgentProfile[]).map((profile) => [`\`${profile}\``, PROFILE_FILES[profile].map((f) => `\`${f}\``).join(', ')]))}

Every profile also installs six shared rules under \`.agents/sketchbook/rules/\` and \`.sketchbook/hammock.json\`, with the skills' briefs and assets from the same catalog.`;

const themesRegion = (root: string): string => {
  const brand = parseJson<{ modes?: string[] }>(readFileSync(join(root, 'brand.config.json'), 'utf8'));
  const presets = (file: string): string[] => {
    const d = parseJson<{ default: string; presets: { id: string }[] }>(readFileSync(join(root, file), 'utf8'));
    return d.presets.map((p) => (p.id === d.default ? `${p.id} (default)` : p.id));
  };
  const radius = presets('harness/standards/radius.json');
  const density = presets('harness/standards/density.json');
  const modes = brand.modes ?? [];
  const links = parseJson<{ links?: Record<string, { from?: string }> }>(readFileSync(join(root, 'spec/tokens/brand-links.json'), 'utf8')).links ?? {};
  const linked = (from: string): string[] => Object.keys(links).filter((t) => links[t]?.from === from);
  const densityTokens = linked('density');
  const radiusTokens = linked('radius');
  return [
    table(['Axis', 'What changes', 'Values come from', 'Today'], [
      ['Mode', 'color roles', '`brand.config.json` > `modes`', modes.join(', ')],
      ['Shape', '`radius.*`', '`harness/standards/radius.json` presets', radius.join(', ')],
      ['Density', `the ${densityTokens.length} density-linked tokens (listed below)`, '`harness/standards/density.json` presets', density.join(', ')],
    ]),
    '',
    `Density-linked tokens (${densityTokens.length}, from \`spec/tokens/brand-links.json\`): ${densityTokens.map((t) => `\`${t}\``).join(', ')}. Radius-linked tokens: ${radiusTokens.length}.`,
    '',
    `Combinations: ${modes.length} modes x ${radius.length} radius presets x ${density.length} density presets = ${modes.length * radius.length * density.length}.`,
  ].join('\n');
};

// The same starter list `sketchbook init` reads; a starter's own wording supplies the "For" column.
const startersTable = (root: string): string => {
  const dir = join(root, 'harness/starters');
  return table(['Starter', 'For'], readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => {
    const s = parseJson<{ id: string; title: string; for?: string }>(readFileSync(join(dir, f), 'utf8'));
    return [`\`${s.id}\`${s.id === DEFAULT_STARTER ? ' (default)' : ''}`, `${s.title} — ${(s.for ?? '').replace(/ This is the default\.$/, '')}`];
  }));
};

// `id` names the markers; `before` is the line a region is first inserted above.
export interface Region { id: string; file: string; before: string; region: (root: string) => string }

export const REGIONS: Region[] = [
  { id: 'agent-profiles', file: 'docs/agent-compatibility.md', before: 'Every profile installs the same', region: agentTable },
  { id: 'theme-axes', file: 'docs/design-docs/themes.md', before: 'Which tokens each axis owns', region: themesRegion },
  { id: 'starters', file: 'docs/getting-started.md', before: 'To see what your current project contains', region: startersTable },
];

export function spliceDocsRegion(md: string, r: Region, region: string): string {
  const replaced = replaceRegion(md, KIND, r.id, region);
  if (replaced !== null) return replaced;
  const anchor = md.indexOf(r.before);
  if (anchor === -1) throw Object.assign(new Error(`adoption anchor "${r.before}" not found`), { fix: `Restore the line, or change the anchor of ${r.id} in scripts/build-docs.mts.` });
  return `${md.slice(0, anchor)}${block(KIND, r.id, region)}\n\n${md.slice(anchor)}`;
}

export interface DocFile { file: string; text: string }

// The decision seed and the docs regions, as their sources produce them now (C6 and F2 check the other regions).
export async function docFiles(root: string): Promise<DocFile[]> {
  const live = await readFile(join(root, 'spec/decisions/DECISIONS.md'), 'utf8');
  const out: DocFile[] = [{ file: SEED, text: decisionSeed(live, citedDecisions(root)) }];
  for (const r of REGIONS) {
    const md = await readFile(join(root, r.file), 'utf8').catch(() => null);
    if (md === null) continue;
    try { out.push({ file: r.file, text: spliceDocsRegion(md, r, r.region(root)) }); }
    catch (e) { throw Object.assign(e as Error, { message: `${r.file}: ${errorMessage(e)}` }); }
  }
  return out;
}

export async function buildDocs(root: string): Promise<string[]> {
  const changed: string[] = [];
  const write = async ({ file, text }: DocFile) => {
    const before = await readFile(join(root, file), 'utf8').catch(() => null);
    if (before !== text) { await writeFile(join(root, file), text); changed.push(file); }
  };
  for (const f of await docFiles(root)) await write(f);
  for (const f of await optionsDocFiles(root)) await write(f);
  const config = parseJson<{ catalog?: { source?: boolean } }>(await readFile(join(root, 'harness.config.json'), 'utf8'));
  changed.push(...(await refreshContractDocs(root, { source: config.catalog?.source === true })).changed);
  return changed;
}

if (isMain(import.meta.url)) {
  try {
    const changed = await buildDocs(process.cwd());
    console.log(`[build:docs] ${changed.length} file(s) updated${changed.length ? `: ${changed.join(', ')}` : ''}`);
  } catch (e) {
    const fix = (e as { fix?: string }).fix;
    console.error(`[build:docs] ${errorMessage(e)}${fix ? `\n  fix: ${fix}` : ''}`);
    process.exitCode = 1;
  }
}
