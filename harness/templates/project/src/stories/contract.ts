import type { TemplateResult } from 'lit';
import { html } from 'lit';

import './docs.css';

// Builds Storybook controls and the variant-matrix story from a component's contract.json,
// so stories can't drift from the contract (generated instead of hand-kept).

type Prop = { type: string; values?: string[]; default?: unknown; note?: string };
type AnatomyPart = { name: string; role?: string; parent?: string | null; optional?: boolean; controlledBy?: string; notes?: string };
type Contract = {
  component: string;
  tag?: string;
  summary: string;
  status?: string;
  props?: Record<string, Prop>;
  anatomy?: AnatomyPart[];
  variantMatrix?: { dimensions: Record<string, string[]>; excludedCombinations?: Record<string, string>[] };
  states?: Record<string, unknown>;
  tokens?: Record<string, string>;
  accessibility?: { keyboard?: Record<string, string>; aria?: string[] };
};

export type UsagePair = { do: string; dont: string };

export function usagePairs(markdown: string): UsagePair[] {
  const block = markdown.split('### Do / Don\'t')[1]?.split('\n## ')[0] ?? '';
  return block
    .split('\n')
    .map((line) => line.replace(/^- /, '').trim())
    .filter(Boolean)
    .map((line) => {
      const [left, right] = line.split(/\s+Don't /);
      return { do: (left ?? '').replace(/^Do /, ''), dont: right ?? '' };
    })
    .filter((pair) => pair.do);
}

const defaultText = (value: unknown) => (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean' ? String(value) : '');

export function argTypesFrom(contract: Contract) {
  const out: Record<string, unknown> = {};
  for (const [name, p] of Object.entries(contract.props ?? {})) {
    if (p.type === 'slot' || p.type === 'instanceSwap') continue;
    const control =
      p.type === 'variant' ? { type: (p.values?.length ?? 0) > 4 ? 'select' : 'inline-radio' } : p.type === 'boolean' ? 'boolean' : p.type === 'number' ? 'number' : 'text';
    out[name] = { control, options: p.values, description: p.note, table: { defaultValue: { summary: defaultText(p.default) } } };
  }
  return out;
}

export function argsFrom(contract: Contract) {
  const out: Record<string, unknown> = {};
  for (const [name, p] of Object.entries(contract.props ?? {})) if (p.default !== undefined && p.default !== null) out[name] = p.default;
  return out;
}

const isExcluded = (combo: Record<string, string>, excluded: Record<string, string>[]) =>
  excluded.some((x) => Object.entries(x).every(([k, v]) => k === 'reason' || combo[k] === v));

const cartesian = (dims: [string, string[]][]) => {
  let combos: Record<string, string>[] = [{}];
  for (const [dim, values] of dims) combos = combos.flatMap((c) => values.map((v) => ({ ...c, [dim]: v })));
  return combos;
};

// Every combination of the matrix dimensions, with excluded cells left visible as n/a.
export function matrixOf(contract: Contract, render: (combo: Record<string, string>) => TemplateResult) {
  const dims = Object.entries(contract.variantMatrix?.dimensions ?? {});
  const excluded = contract.variantMatrix?.excludedCombinations ?? [];
  if (!dims.length) return html`<div class="sb-matrix">${render({})}</div>`;

  const rowDim = dims[0]![0];
  const colDim = dims.length > 1 ? dims[dims.length - 1]![0] : '';
  const midDims = dims.slice(1, -1);
  const rowValues = dims[0]![1];
  const colValues = colDim ? dims[dims.length - 1]![1] : [''];
  const midCombos = cartesian(midDims);

  const header = html`<div class="sb-matrix-row sb-matrix-head">
    <div class="sb-matrix-corner">${rowDim}${colDim ? ` / ${colDim}` : ''}</div>
    ${colValues.map((col) => html`<div class="sb-matrix-colhead">${col || contract.component}</div>`)}
  </div>`;

  const body = rowValues.flatMap((row) =>
    midCombos.map((mid) => {
      const rowLabel = [row, ...midDims.map(([name]) => mid[name])].filter(Boolean).join(' · ');
      return html`<div class="sb-matrix-row">
        <div class="sb-matrix-rowhead">${rowLabel}</div>
        ${colValues.map((col) => {
          const combo = { [rowDim]: row, ...mid, ...(colDim ? { [colDim]: col } : {}) };
          return html`<div class="sb-matrix-cell">${isExcluded(combo, excluded) ? html`<span class="sb-matrix-na">n/a</span>` : render(combo)}</div>`;
        })}
      </div>`;
    }),
  );

  return html`<div class="sb-matrix" style=${`grid-template-columns:minmax(8rem,12rem) repeat(${colValues.length}, minmax(6rem, 1fr))`}>${header}${body}</div>`;
}

const stripContract = (markdown: string) =>
  markdown
    .replace(/^---[\s\S]*?---\s*/, '')
    .replace(/^# .*\n+/, '')
    .replace(/ ?Typed spec: \[contract\.json\]\(\.\/contract\.json\)\.?/, '')
    .replace(/\n## Spec for agents[\s\S]*$/, '\n')
    .trim();

const frontMatter = (markdown: string, key: string) => markdown.match(new RegExp(`^${key}:\\s*(.+)$`, 'm'))?.[1]?.trim() ?? '';

const summaryOf = (markdown: string, contract?: Contract) => {
  if (contract?.summary) return contract.summary;
  const quote = markdown.match(/^> (.+)$/m)?.[1];
  return (quote ?? '').replace(/\s*Typed spec:.*$/, '').trim();
};

export function anatomyTree(contract?: Contract): string {
  const parts = contract?.anatomy ?? [];
  if (!parts.length) return '';
  const kids = (parent: string | null) => parts.filter((p) => (p.parent ?? null) === parent);
  const walk = (part: AnatomyPart, prefix: string, last: boolean, root: boolean): string[] => {
    const branch = root ? '' : `${prefix}${last ? '└── ' : '├── '}`;
    const next = root ? '' : `${prefix}${last ? '    ' : '│   '}`;
    const line = `${branch}${part.name}${part.optional ? ' (optional)' : ''}`;
    const children = kids(part.name);
    return [line, ...children.flatMap((child, i) => walk(child, next, i === children.length - 1, false))];
  };
  return kids(null)
    .flatMap((root, i, all) => walk(root, '', i === all.length - 1, true))
    .join('\n');
}

// Short docs header: summary, quiet status, contract link. Full contract stays collapsed on the docs page.
export function docsFrom(markdown: string, contract?: Contract) {
  const status = contract?.status || frontMatter(markdown, 'status') || 'stable';
  const summary = summaryOf(markdown, contract);
  return `${summary}

${status} · contract.md`;
}

export function docsContract(markdown: string) {
  return stripContract(markdown);
}

export function docsMeta(markdown: string, contract?: Contract) {
  return {
    description: { component: docsFrom(markdown, contract) },
    sketchbookAnatomy: anatomyTree(contract),
    sketchbookContract: docsContract(markdown),
    sketchbookStatus: contract?.status || frontMatter(markdown, 'status') || 'stable',
    sketchbookSheet: {
      tag: contract?.tag ?? '',
      component: contract?.component ?? '',
      tokens: contract?.tokens ?? {},
      states: Object.keys(contract?.states ?? {}),
      keyboard: contract?.accessibility?.keyboard ?? {},
      aria: contract?.accessibility?.aria ?? [],
      dimensions: contract?.variantMatrix?.dimensions ?? {},
      excluded: contract?.variantMatrix?.excludedCombinations ?? [],
      usage: usagePairs(markdown),
    },
  };
}

export function copyChip(value: string, label = value) {
  const copy = async (event: Event) => {
    const button = event.currentTarget as HTMLButtonElement;
    const live = button.parentElement?.querySelector('[data-copy-live]');
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      /* Clipboard can be blocked; still show the label swap so the control stays honest. */
    }
    const previous = button.textContent;
    button.textContent = 'Copied';
    button.dataset.copied = 'true';
    if (live) live.textContent = `Copied ${value}`;
    window.setTimeout(() => {
      button.textContent = previous;
      delete button.dataset.copied;
      if (live) live.textContent = '';
    }, 1200);
  };
  return html`<span class="sb-copy">
    <button type="button" class="sb-copy-chip" @click=${copy}>${label}</button>
    <span class="sb-copy-live" data-copy-live aria-live="polite"></span>
  </span>`;
}