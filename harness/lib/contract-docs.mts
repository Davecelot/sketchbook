import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { ComponentContract, Element, Event, Prop } from '../../generated/types/contract.js';
import { parseJson } from './files.mjs';
import * as regions from './doc-regions.mjs';

export const MARKER_LABELS = ['props', 'matrix'] as const;
export type MarkerLabel = (typeof MARKER_LABELS)[number];

const KIND = 'contract-doc';
export const startMarker = (label: MarkerLabel): string => regions.startMarker(KIND, label);
export const endMarker = (label: MarkerLabel): string => regions.endMarker(KIND, label);
export const extractRegion = (md: string, label: MarkerLabel): string | null => regions.extractRegion(md, KIND, label);

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const propType = (p: Prop): string => {
  if (p.type === 'variant') return (p.values ?? []).join(', ');
  if (p.type === 'slot') return 'slot';
  if (p.type === 'instanceSwap') return p.attribute ? `slot (${p.attribute})` : 'slot (swap)';
  return p.type;
};

const propDefault = (p: Prop): string => {
  if (p.default === undefined || p.default === null) return '—';
  if (p.default === '') return '""';
  return String(p.default);
};

const propName = (name: string, p: Prop): string =>
  p.attribute && p.attribute !== name && p.type !== 'instanceSwap' ? `\`${name}\` (\`${p.attribute}\`)` : `\`${name}\``;

const propNote = (p: Prop): string => [p.required && 'Required.', p.proposal && 'Proposal.', p.note].filter(Boolean).join(' ');

const propRow = (name: string, p: Prop): string[] => [propName(name, p), propType(p), propDefault(p), propNote(p)];

const eventRows = (events: Record<string, Event> | undefined): string[][] =>
  Object.entries(events ?? {}).map(([name, e]) => [`\`${name}\` (event)`, e.detail ?? '—', '—', e.note]);

const rows = (el: Pick<Element, 'props' | 'events'>): string[][] => [
  ...Object.entries(el.props ?? {}).map(([name, p]) => propRow(name, p)),
  ...eventRows(el.events),
];

// An Element column only when the contract declares sub-elements.
export function propsRegion(contract: ComponentContract): string | null {
  const elements = contract.elements ?? [];
  if (!elements.some((el) => rows(el).length)) return regions.mdTable(['Prop', 'Type', 'Default', 'Notes'], rows(contract));
  const tagged = [contract, ...elements].flatMap((el) => rows(el).map((row) => [`\`${el.tag}\``, ...row]));
  return regions.mdTable(['Element', 'Prop', 'Type', 'Default', 'Notes'], tagged);
}

export function matrixRegion(contract: ComponentContract): string | null {
  const matrix = contract.variantMatrix;
  if (!matrix) return null;
  const dims = Object.entries(matrix.dimensions);
  const total = dims.reduce((n, [, values]) => n * values.length, 1);
  const dimsLine = dims.map(([dim, values]) => `\`${dim}\` (${values.join(', ')})`).join(' × ');
  const excluded = (matrix.excludedCombinations ?? []).filter(isRecord);
  const lines = [`${dimsLine} = ${total} combination${total === 1 ? '' : 's'}${excluded.length ? `, ${excluded.length} excluded` : ''}.`];
  for (const e of excluded) {
    const combo = Object.entries(e).filter(([k]) => k !== 'reason').map(([k, v]) => `\`${k}=${String(v)}\``).join(' × ');
    lines.push(`- ${combo} — ${String(e.reason)}`);
  }
  return lines.join('\n');
}

export function contractRegions(contract: ComponentContract): Record<MarkerLabel, string | null> {
  return { props: propsRegion(contract), matrix: matrixRegion(contract) };
}

const HEADING: Record<MarkerLabel, RegExp> = { props: /^## .*Props \/ API.*$/m, matrix: /^## .*Variant matrix.*$/m };

// The section under a label's heading, up to the next `## ` heading (null: no such heading).
function section(md: string, label: MarkerLabel): { heading: string; start: number; body: string } | null {
  const heading = HEADING[label].exec(md)?.[0];
  if (!heading) return null;
  const start = md.indexOf(heading) + heading.length;
  const rest = md.slice(start);
  const next = /^## /m.exec(rest);
  return { heading, start, body: next ? rest.slice(0, next.index) : rest };
}

// `keep` is the old body's prose on first adoption: it moves after the end marker.
export function spliceRegion(md: string, label: MarkerLabel, region: string, keep?: string): string {
  const found = section(md, label);
  if (!found) return md;
  // An earlier generator could leave a marker on the heading line itself.
  const clean = found.heading.replace(/<!--[^>]*-->/g, '').trimEnd();
  if (clean !== found.heading) return spliceRegion(md.split(found.heading).join(clean), label, region, keep);
  const { start, body } = found;
  const open = startMarker(label);
  const close = endMarker(label);
  const at = body.indexOf(open);
  const end = body.indexOf(close);
  const block = `${open}\n${region}\n${close}`;
  const next = at !== -1 && end !== -1
    ? `${body.slice(0, at)}${block}${body.slice(end + close.length)}`
    : `\n\n${block}${keep ? `\n\n${keep}\n\n` : '\n\n'}`;
  return `${md.slice(0, start)}${next}${md.slice(start + body.length)}`;
}

// Prose of a not-yet-adopted section, without its hand-written table.
export function humanBody(md: string, label: MarkerLabel): string {
  const found = section(md, label);
  if (!found || found.body.includes(`${KIND}:generated:`)) return '';
  return found.body.split('\n').filter((l) => !/^\s*\|/.test(l)).join('\n').trim();
}

// Outside the catalog's source repo, a contract.md without markers is team-owned: only marked regions are refreshed.
export async function refreshContractDocs(root: string, { source }: { source: boolean }): Promise<{ changed: string[]; unadopted: number }> {
  const dir = join(root, 'spec/components');
  const names = (await readdir(dir, { withFileTypes: true })).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  const changed: string[] = [];
  let unadopted = 0;
  for (const name of names) {
    let contract: ComponentContract;
    let md: string;
    try {
      contract = parseJson<ComponentContract>(await readFile(join(dir, name, 'contract.json'), 'utf8'));
      md = await readFile(join(dir, name, 'contract.md'), 'utf8');
    } catch { continue; }
    const wanted = contractRegions(contract);
    let next = md;
    for (const label of MARKER_LABELS) {
      const region = wanted[label];
      if (!region) continue;
      const marked = next.includes(startMarker(label));
      if (!marked && !source) { unadopted++; continue; }
      next = spliceRegion(next, label, region, marked ? undefined : humanBody(next, label));
    }
    if (next !== md) {
      await writeFile(join(dir, name, 'contract.md'), next);
      changed.push(`spec/components/${name}/contract.md`);
    }
  }
  return { changed, unadopted };
}
