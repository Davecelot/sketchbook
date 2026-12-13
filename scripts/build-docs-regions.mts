import { readFile, writeFile } from 'node:fs/promises';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { parseJson } from '../harness/lib/files.mjs';
import { PROFILE_FILES, type AgentProfile } from '../harness/lib/agent-config.mjs';
import { DEFAULT_STARTER } from '../harness/commands/start.mjs';

const START = (what: string): string => `<!-- GENERATED from ${what} by npm run build:docs-regions; do not edit between the markers. -->`;
const END = '<!-- /GENERATED -->';

// Replaces the text between the markers, adopting a body that has none yet (inserted before the given anchor line).
function splice(md: string, what: string, region: string, before: string): string {
  const start = START(what);
  const at = md.indexOf(start);
  const regionText = `${start}\n${region}\n${END}`;
  if (at !== -1) {
    const close = md.indexOf(END, at);
    if (close === -1) throw new Error(`Unmatched GENERATED markers in ${what}.`);
    return md.slice(0, at) + regionText + md.slice(close + END.length);
  }
  const anchor = md.indexOf(before);
  if (anchor === -1) throw new Error(`Adoption anchor not found for ${what}.`);
  return md.slice(0, anchor) + regionText + '\n\n' + md.slice(anchor);
}

// -- docs/agent-compatibility.md: the --agent profile table, from the profile file map. The staged
// Claude layer stays hand-written prose (its own paragraph below the table).
const agentTable = (): string => {
  const rows = (Object.keys(PROFILE_FILES) as AgentProfile[]).map((profile) => {
    const files = PROFILE_FILES[profile].map((f) => `\`${f}\``).join(', ');
    return `| \`${profile}\` | ${files} |`;
  });
  return ['| `--agent` profile | Project files |', '| --- | --- |', ...rows].join('\n');
};

// -- docs/design-docs/themes.md: the theme-axis table and the counts it derives, from brand.config.json,
// the standards presets and spec/tokens/brand-links.json. Column prose is the stable hand wording.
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
  const lines = [
    '| Axis | What changes | Values come from | Today |',
    '| --- | --- | --- | --- |',
    `| Mode | color roles | \`brand.config.json\` > \`modes\` | ${modes.join(', ')} |`,
    `| Shape | \`radius.*\` | \`harness/standards/radius.json\` presets | ${radius.join(', ')} |`,
    `| Density | the ${densityTokens.length} density-linked tokens (listed below) | \`harness/standards/density.json\` presets | ${density.join(', ')} |`,
    '',
    `Density-linked tokens (${densityTokens.length}, from \`spec/tokens/brand-links.json\`): ${densityTokens.map((t) => `\`${t}\``).join(', ')}. Radius-linked tokens: ${radiusTokens.length}.`,
    '',
    `Combinations: ${modes.length} modes x ${radius.length} radius presets x ${density.length} density presets = ${modes.length * radius.length * density.length}.`,
  ];
  return lines.join('\n');
};

// -- docs/getting-started.md: the starter table, from harness/starters/*.json (the same list `sketchbook
// init` reads). A starter's own wording supplies the "For" column.
const startersTable = (root: string): string => {
  const dir = join(root, 'harness/starters');
  const rows = readdirSync(dir).filter((f) => f.endsWith('.json')).sort().map((f) => {
    const s = parseJson<{ id: string; title: string; for?: string }>(readFileSync(join(dir, f), 'utf8'));
    const for_ = (s.for ?? '').replace(/ This is the default\.$/, '');
    return `| \`${s.id}\`${s.id === DEFAULT_STARTER ? ' (default)' : ''} | ${s.title} — ${for_} |`;
  });
  return ['| Starter | For |', '| --- | --- |', ...rows].join('\n');
};

export interface Region { file: string; what: string; before: string; region: (root: string) => string }

export const REGIONS: Region[] = [
  { file: 'docs/agent-compatibility.md', what: 'harness/lib/agent-config.mts', before: 'Every profile installs the same', region: agentTable },
  { file: 'docs/design-docs/themes.md', what: 'brand.config.json, harness/standards/{radius,density}.json and spec/tokens/brand-links.json', before: 'Which tokens each axis owns', region: themesRegion },
  { file: 'docs/getting-started.md', what: 'harness/starters/*.json', before: 'To see what your current project contains', region: startersTable },
];

// The new content of each region file: the file's text with every region spliced in.
export async function regionFiles(root: string): Promise<{ file: string; text: string }[]> {
  const out: { file: string; text: string }[] = [];
  for (const r of REGIONS) {
    const md = await readFile(join(root, r.file), 'utf8');
    out.push({ file: r.file, text: splice(md, r.what, r.region(root), r.before) });
  }
  return out;
}

export async function applyRegions(root: string): Promise<number> {
  const files = await regionFiles(root);
  for (const { file, text } of files) await writeFile(join(root, file), text);
  return files.length;
}

const isMain = process.argv[1] && process.argv[1].endsWith('build-docs-regions.mjs');
if (isMain) {
  const n = await applyRegions(process.cwd());
  console.log(`[build:docs-regions] regenerated ${n} doc region file(s)`);
}
