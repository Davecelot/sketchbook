import { readdirSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { radiusSteps } from '../standards/resolve.mjs';
import type { Catalog, Family, JsonObject, Preset } from '../standards/resolve.mjs';
import { readJson } from './files.mjs';
import * as regions from './doc-regions.mjs';

export interface RegionSpec {
  label: string;
  families: string[];
  // A custom value column shows only the derived summary, not the description.
  valueCol?: string;
  // Locates the table to adopt on the first run (default: the "## Options" heading).
  anchor?: string;
}

// Which reference file gets which generated regions. Files not listed (semantic-naming.md,
// token-naming-glossary.md) are judgment-only and stay hand-written.
export const REFERENCE_REGIONS: Record<string, RegionSpec[]> = {
  'border-width.md': [{ label: 'borderWidth', families: ['borderWidth'] }],
  'color.md': [
    { label: 'rampMethods', families: ['rampMethods'], anchor: 'Ramp methods (how one brand color becomes a ramp)' },
    { label: 'neutrals', families: ['neutrals'], anchor: 'Neutral tint (the grey family under the page, borders and text)' },
  ],
  'contrast.md': [{ label: 'contrast', families: ['contrast'], valueCol: 'Targets' }],
  'density.md': [{ label: 'density', families: ['density'], valueCol: 'Control heights sm / default / lg' }],
  'elevation.md': [{ label: 'elevation', families: ['elevation'] }],
  'iconography.md': [{ label: 'iconSizes', families: ['iconSizes'] }],
  'layout-grid.md': [{ label: 'layout-grid', families: ['layoutGrid', 'breakpoints'] }],
  'motion.md': [{ label: 'motion', families: ['motion'] }],
  'opacity.md': [{ label: 'opacity', families: ['opacity'] }],
  'radius.md': [{ label: 'radius', families: ['radius'] }],
  'spacing-grid.md': [{ label: 'spacing', families: ['spacing'] }],
  'typography.md': [{ label: 'typography', families: ['typeScale', 'weights', 'lineHeight', 'letterSpacing'] }],
  'z-index.md': [{ label: 'zIndex', families: ['zIndex'] }],
};

export const KIND = 'options-doc';
export const REFERENCES_DIR = 'harness/templates/agent-catalog/foundations/references';

// The catalog in `root`, not the engine's cached one: the guides and the standards they render live in the same repo.
export function catalogAt(root: string): Catalog {
  const dir = join(root, 'harness/standards');
  return Object.fromEntries(readdirSync(dir).filter((n) => n.endsWith('.json')).sort().map((n) => {
    const f = readJson<Family>(join(dir, n));
    return [f.family, f];
  }));
}

// Per-family summary of the preset values (null: the description alone describes the preset).
const fmt = (x: unknown): string => (typeof x === 'string' || typeof x === 'number' || typeof x === 'boolean' ? `${x}` : '');
const SUMMARY: Record<string, (v: JsonObject) => string | null> = {
  breakpoints: (v) => `${Object.values(v).map(fmt).join(', ')} px`,
  contrast: (v) => 'text' in v
    ? `Text ${fmt(v.text)}:1, large text ${fmt(v['large-text'])}:1, UI ${fmt(v.ui)}:1`
    : `Lc ${fmt(v.bodyPreferred)} preferred body, ${fmt(v.bodyMin)} minimum body, ${fmt(v.contentText)} other text, ${fmt(v.largeHeavy)} large/heavy text, ${fmt(v.placeholderDisabled)} placeholder/disabled, ${fmt(v.nonTextMin)} minimum non-text`,
  density: (v) => {
    const h = v.height as JsonObject | undefined;
    return h ? `${fmt(h.sm)} / ${fmt(h.default)} / ${fmt(h.lg)} px` : null;
  },
  iconSizes: (v) => `${fmt(v.sm)} / ${fmt(v.default)} / ${fmt(v.lg)} / ${fmt(v.xl)} px (sm / default / lg / xl)`,
  layoutGrid: (v) => `${fmt(v.columns)} columns, ${fmt(v.gutter)}px gutter, ${fmt(v.margin)}px margin`,
  motion: (v) => {
    const d = Object.values((v.durations as JsonObject) ?? {}).map(Number);
    return d.length ? `${Math.min(...d)}–${Math.max(...d)} ms` : null;
  },
  neutrals: (v) => (Number(v.chroma) > 0 ? `hue ${fmt(v.hue)}, chroma ${fmt(v.chroma)}` : null),
  opacity: (v) => {
    const steps = Object.values(v).filter((x) => Number(x) > 0).map((x) => Math.round(Number(x) * 100));
    return steps.length ? `Steps: ${steps.join(', ')} %` : null;
  },
  radius: (v) => {
    const r = Number(v.base);
    if (!Number.isFinite(r)) return null;
    return `Base ${r}: xs–xl ${Object.values(radiusSteps(r)).join(', ')} px`;
  },
  typeScale: (v) => (v.ratio !== undefined ? `Ratio ${fmt(v.ratio)}` : null),
  weights: (v) => `Weights: ${Object.values(v).map(fmt).join(', ')}`,
  zIndex: (v) => {
    const values = v.values as JsonObject | undefined;
    const roles = v.roles as JsonObject | undefined;
    if (!values || !roles) return null;
    const named = Object.entries(roles)
      .sort((a, b) => Number(values[fmt(a[1])]) - Number(values[fmt(b[1])]))
      .map(([role, val]) => `${role} ${fmt(values[fmt(val)])}`)
      .filter((x) => !x.includes('undefined'));
    return named.length ? named.join(', ') : null;
  },
};

const shortUrl = (url: string): string => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

const sourceCell = (p: Preset): string => {
  const parts = [p.sourceNote ?? (p.source ? null : 'ours')];
  if (typeof p.source === 'string' && p.source) parts.push(`[${shortUrl(p.source)}](${p.source})`);
  return parts.filter((x): x is string => Boolean(x)).join('; ');
};

// The Options table for one region spec, from the standards families (in spec order).
export function presetRegion(families: Family[], spec: RegionSpec): string | null {
  const rows = families.flatMap((f) => f.presets.map((p) => {
    const id = `\`${f.family}: ${p.id}\`${f.default === p.id ? ' (default)' : ''}${p.implemented === false ? ' (not implemented)' : ''}`;
    const summary = SUMMARY[f.family]?.(p.values) ?? null;
    const what = spec.valueCol
      ? summary ?? '—'
      : f.family === 'neutrals' && summary
        ? `${p.description ?? ''} (${summary})`
        : [summary, p.description].filter((x): x is string => Boolean(x)).join('. ') || '—';
    return [id, what, p.pickWhen ?? '—', sourceCell(p)];
  }));
  return regions.mdTable(['Preset id', spec.valueCol ?? 'What it is', 'Pick it when', 'Source'], rows);
}

// Adoption wraps the first table after the anchor line (the table runs to the next blank line) so the
// surrounding prose stays put; with markers present only the region between them is rewritten.
export function spliceRegion(md: string, spec: RegionSpec, region: string): string {
  const replaced = regions.replaceRegion(md, KIND, spec.label, region);
  if (replaced !== null) return replaced;
  const anchorRe = spec.anchor
    ? new RegExp(`^${spec.anchor.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}.*$`, 'm')
    : /^## Options.*$/m;
  const at = anchorRe.exec(md);
  if (!at) return md;
  const afterAnchor = at.index + at[0].length;
  const tableAt = /^\|/m.exec(md.slice(afterAnchor));
  if (!tableAt) return md;
  const tableStart = afterAnchor + tableAt.index;
  const blankAt = /\n(?:[ \t]*\n|$)/.exec(md.slice(tableStart));
  const tableEnd = blankAt ? tableStart + blankAt.index : md.length;
  return `${md.slice(0, tableStart)}${regions.block(KIND, spec.label, region)}${md.slice(tableEnd)}`;
}

const familiesOf = (catalog: Catalog, spec: RegionSpec): Family[] => spec.families.map((name) => {
  const f = catalog[name];
  if (!f) throw Object.assign(new Error(`unknown standards family "${name}"`), { fix: 'Fix REFERENCE_REGIONS in harness/lib/options-docs.mts.' });
  return f;
});

// Every reference guide with its regions regenerated.
export async function optionsDocFiles(root: string): Promise<{ file: string; text: string }[]> {
  const catalog = catalogAt(root);
  const out: { file: string; text: string }[] = [];
  for (const [name, specs] of Object.entries(REFERENCE_REGIONS)) {
    const file = `${REFERENCES_DIR}/${name}`;
    let text = await readFile(join(root, file), 'utf8');
    try {
      for (const spec of specs) {
        const region = presetRegion(familiesOf(catalog, spec), spec);
        if (region) text = spliceRegion(text, spec, region);
      }
    } catch (e) { throw Object.assign(e as Error, { message: `${file}: ${(e as Error).message}` }); }
    out.push({ file, text });
  }
  return out;
}
