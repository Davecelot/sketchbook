import { basename } from 'node:path';
import type { TokenEdge, TokenGraph, TokenMode, TokenNode, TokenRaw, TokenTier } from '../shared/token-graph.js';
import { lineOf, readContainedFile, walkContainedFiles } from './safe-fs.js';

const MAX_RESOLVE_DEPTH = 32;
const MAX_RESOLVED_CHARS = 65_536;
const ALIAS = /\{([A-Za-z0-9_./-]+)\}/g;
const CSS_VAR = /var\(\s*(--sb-[A-Za-z0-9-]+)\s*\)/g;
const CSS_DECL = /--sb-([A-Za-z0-9-]+)\s*:\s*([^;]+);/g;

interface Draft {
  id: string;
  name: string;
  tier: TokenTier;
  category: string;
  raw: TokenRaw;
  source: string;
  line: number | null;
}

function cssName(id: string): string {
  return `--sb-${id.replaceAll('.', '-')}`;
}

function categoryOf(name: string, tier: TokenTier, raw = ''): string {
  if (tier !== 'component') {
    const head = name.split('.')[0] ?? 'other';
    if (head === 'font') return 'type';
    if (head === 'shadow') return 'elevation';
    return head;
  }
  const refs = refsFromRaw(raw);
  const source = refs[0] ?? name;
  const head = source.split('.')[0] ?? 'other';
  if (head === 'font') return 'type';
  if (head === 'shadow') return 'elevation';
  if (refs[0]) return categoryOf(refs[0], 'semantic');
  return head;
}

function stringifyValue(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (value == null) return '';
  return JSON.stringify(value);
}

function collectRefs(value: unknown, into: Set<string>, cssIndex?: Map<string, string>): void {
  if (typeof value === 'string') {
    for (const match of value.matchAll(ALIAS)) into.add(match[1] ?? '');
    for (const match of value.matchAll(CSS_VAR)) {
      const css = match[1] ?? '';
      const known = cssIndex?.get(css);
      into.add(known ?? css.replace(/^--sb-/, '').replaceAll('-', '.'));
    }
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectRefs(item, into, cssIndex);
    return;
  }
  if (value && typeof value === 'object') {
    for (const item of Object.values(value as Record<string, unknown>)) collectRefs(item, into, cssIndex);
  }
}

function walkDtcg(node: unknown, path: string[], out: Array<{ name: string; value: unknown }>): void {
  if (!node || typeof node !== 'object' || Array.isArray(node)) return;
  const record = node as Record<string, unknown>;
  if ('$value' in record) {
    out.push({ name: path.join('.'), value: record.$value });
    return;
  }
  for (const [key, child] of Object.entries(record)) {
    if (key.startsWith('$')) continue;
    walkDtcg(child, [...path, key], out);
  }
}

function addDraft(map: Map<string, Draft>, draft: Draft, mode: TokenMode, raw: string): void {
  const existing = map.get(draft.id);
  if (!existing) {
    const next = { ...draft, raw: { ...draft.raw } };
    if (mode === 'light') next.raw.light = raw;
    else if (mode === 'dark') next.raw.dark = raw;
    else next.raw.base = raw;
    map.set(draft.id, next);
    return;
  }
  if (mode === 'light') existing.raw.light = raw;
  else if (mode === 'dark') existing.raw.dark = raw;
  else existing.raw.base = raw;
  if (!existing.source) existing.source = draft.source;
}

function rawFor(draft: Draft, mode: 'light' | 'dark'): string | undefined {
  if (mode === 'light') return draft.raw.light ?? draft.raw.base;
  return draft.raw.dark ?? draft.raw.light ?? draft.raw.base;
}

function refsFromRaw(raw: string | undefined, cssIndex?: Map<string, string>): string[] {
  if (!raw) return [];
  const refs = new Set<string>();
  collectRefs(raw, refs, cssIndex);
  try {
    collectRefs(JSON.parse(raw) as unknown, refs, cssIndex);
  } catch {
    return [...refs].filter(Boolean).sort((a, b) => a.localeCompare(b));
  }
  return [...refs].filter(Boolean).sort((a, b) => a.localeCompare(b));
}

function tokenLine(text: string, name: string): number | null {
  const direct = lineOf(text, `"${name}"`);
  if (direct) return direct;
  const parts = name.split('.');
  const lines = text.split('\n');
  let from = 0;
  let line: number | null = null;
  for (const part of parts) {
    const needle = `"${part}"`;
    let found = -1;
    for (let i = from; i < lines.length; i += 1) {
      if ((lines[i] ?? '').includes(needle)) {
        found = i;
        break;
      }
    }
    if (found < 0) return lineOf(text, `"${parts.at(-1) ?? name}"`);
    from = found;
    line = found + 1;
  }
  return line;
}

function resolveValue(
  id: string,
  mode: 'light' | 'dark',
  drafts: Map<string, Draft>,
  stack: string[],
  cycles: string[][],
  unresolved: Array<{ id: string; ref: string; mode: TokenMode }>,
  memo: Map<string, string | null>,
  cssIndex: Map<string, string>,
): string | null {
  const key = `${mode}:${id}`;
  if (!stack.includes(id) && memo.has(key)) return memo.get(key) ?? null;
  if (stack.length > MAX_RESOLVE_DEPTH) {
    unresolved.push({ id, ref: id, mode });
    return null;
  }
  if (stack.includes(id)) {
    const start = stack.indexOf(id);
    const path = [...stack.slice(start), id];
    const cycleKey = path.join('>');
    if (!cycles.some((item) => item.join('>') === cycleKey)) cycles.push(path);
    return null;
  }
  const draft = drafts.get(id);
  if (!draft) {
    unresolved.push({ id: stack.at(-1) ?? id, ref: id, mode });
    return null;
  }
  const raw = rawFor(draft, mode);
  if (raw === undefined) {
    unresolved.push({ id, ref: id, mode });
    memo.set(key, null);
    return null;
  }
  const refs = refsFromRaw(raw, cssIndex);
  if (!refs.length) {
    if (raw.length > MAX_RESOLVED_CHARS) {
      unresolved.push({ id, ref: id, mode });
      memo.set(key, null);
      return null;
    }
    memo.set(key, raw);
    return raw;
  }
  if (refs.length === 1 && /^\{[^}]+\}$/.test(raw.trim())) {
    const leaf = resolveValue(refs[0] ?? '', mode, drafts, [...stack, id], cycles, unresolved, memo, cssIndex);
    memo.set(key, leaf);
    return leaf;
  }
  let next = raw;
  for (const ref of refs) {
    const leaf = resolveValue(ref, mode, drafts, [...stack, id], cycles, unresolved, memo, cssIndex);
    if (leaf == null) {
      memo.set(key, null);
      return null;
    }
    next = next.replaceAll(`{${ref}}`, leaf);
    if (next.length > MAX_RESOLVED_CHARS) {
      unresolved.push({ id, ref, mode });
      memo.set(key, null);
      return null;
    }
  }
  memo.set(key, next);
  return next;
}

function parseJsonTokens(root: string, rel: string, tier: TokenTier, mode: TokenMode, drafts: Map<string, Draft>): void {
  const text = readContainedFile(root, rel);
  if (!text) return;
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    return;
  }
  const tokens: Array<{ name: string; value: unknown }> = [];
  walkDtcg(parsed, [], tokens);
  for (const token of tokens) {
    if (!token.name) continue;
    addDraft(
      drafts,
      {
        id: token.name,
        name: token.name,
        tier,
        category: categoryOf(token.name, tier, stringifyValue(token.value)),
        raw: {},
        source: rel,
        line: tokenLine(text, token.name),
      },
      mode,
      stringifyValue(token.value),
    );
  }
}

function parseComponentTokens(root: string, drafts: Map<string, Draft>): void {
  const files = walkContainedFiles(root, 'spec/components', { extensions: ['contract.json'], maxFiles: 200 });
  for (const rel of files) {
    if (!rel.endsWith('/contract.json')) continue;
    const text = readContainedFile(root, rel);
    if (!text) continue;
    let parsed: { tokens?: Record<string, unknown> };
    try {
      parsed = JSON.parse(text) as { tokens?: Record<string, unknown> };
    } catch {
      continue;
    }
    for (const [name, value] of Object.entries(parsed.tokens ?? {})) {
      addDraft(
        drafts,
        {
          id: name,
          name,
          tier: 'component',
          category: categoryOf(name, 'component', stringifyValue(value)),
          raw: {},
          source: rel,
          line: lineOf(text, `"${name}"`),
        },
        'all',
        stringifyValue(value),
      );
    }
  }
}

function cssToId(css: string, drafts: Map<string, Draft>, cssIndex: Map<string, string>): string | null {
  const known = cssIndex.get(css);
  if (known) return known;
  const stripped = css.replace(/^--sb-/, '');
  for (const id of drafts.keys()) {
    if (id.replaceAll('.', '-') === stripped) return id;
  }
  return null;
}

function parseCssTokens(root: string, drafts: Map<string, Draft>, cssIndex: Map<string, string>): Array<{ from: string; to: string; mode: TokenMode }> {
  const rel = 'generated/css/tokens.css';
  const text = readContainedFile(root, rel, 2_097_152);
  const edges: Array<{ from: string; to: string; mode: TokenMode }> = [];
  if (!text) return edges;
  let mode: TokenMode = 'light';
  for (const line of text.split('\n')) {
    if (line.includes('[data-theme="dark"]') || line.includes(':root:not([data-theme])')) mode = 'dark';
    else if (line.includes('[data-theme="light"]') || line.startsWith(':root')) mode = 'light';
    for (const decl of line.matchAll(CSS_DECL)) {
      const css = `--sb-${decl[1] ?? ''}`;
      const value = (decl[2] ?? '').replace(/\/\*.*\*\//g, '').trim();
      const id = cssToId(css, drafts, cssIndex);
      if (!id) continue;
      cssIndex.set(css, id);
      for (const match of value.matchAll(CSS_VAR)) {
        const from = cssToId(match[1] ?? '', drafts, cssIndex);
        if (from) edges.push({ from, to: id, mode });
      }
    }
  }
  return edges;
}

function parseUsage(root: string, drafts: Map<string, Draft>, cssIndex: Map<string, string>): Array<{ from: string; to: string }> {
  const files = walkContainedFiles(root, 'src/components', { extensions: ['.styles.ts', '.scss'], maxFiles: 400 });
  const edges: Array<{ from: string; to: string }> = [];
  for (const rel of files) {
    const text = readContainedFile(root, rel);
    if (!text) continue;
    const slug = rel.split('/')[2] ?? basename(rel);
    const usageId = `usage:${slug}`;
    if (!drafts.has(usageId)) {
      drafts.set(usageId, {
        id: usageId,
        name: slug,
        tier: 'component',
        category: 'usage',
        raw: { base: slug },
        source: rel,
        line: 1,
      });
    }
    const seen = new Set<string>();
    for (const match of text.matchAll(CSS_VAR)) {
      const css = match[1] ?? '';
      const id = cssToId(css, drafts, cssIndex);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      edges.push({ from: id, to: usageId });
    }
  }
  return edges;
}

function edgeKey(edge: TokenEdge): string {
  return `${edge.from}|${edge.to}|${edge.kind}|${edge.mode ?? 'all'}`;
}

export function buildTokenGraph(root: string): TokenGraph {
  const drafts = new Map<string, Draft>();
  const foundation = walkContainedFiles(root, 'spec/tokens/foundation', { extensions: ['.tokens.json'], maxFiles: 64 });
  for (const rel of foundation) parseJsonTokens(root, rel, 'foundation', 'all', drafts);
  parseJsonTokens(root, 'spec/tokens/semantic/base.tokens.json', 'semantic', 'all', drafts);
  parseJsonTokens(root, 'spec/tokens/semantic/light.tokens.json', 'semantic', 'light', drafts);
  parseJsonTokens(root, 'spec/tokens/semantic/dark.tokens.json', 'semantic', 'dark', drafts);
  parseComponentTokens(root, drafts);

  const cssIndex = new Map<string, string>();
  for (const id of drafts.keys()) cssIndex.set(cssName(id), id);
  const cssEdges = parseCssTokens(root, drafts, cssIndex);
  const usageEdges = parseUsage(root, drafts, cssIndex);

  const aliasEdges: TokenEdge[] = [];
  for (const draft of drafts.values()) {
    if (draft.id.startsWith('usage:')) continue;
    const modes: Array<{ mode: TokenMode; raw?: string }> = [
      { mode: 'all', raw: draft.raw.base },
      { mode: 'light', raw: draft.raw.light },
      { mode: 'dark', raw: draft.raw.dark },
    ];
    for (const item of modes) {
      for (const ref of refsFromRaw(item.raw, cssIndex)) {
        aliasEdges.push({ from: ref, to: draft.id, mode: item.mode, kind: 'alias' });
      }
    }
  }
  for (const edge of cssEdges) aliasEdges.push({ from: edge.from, to: edge.to, mode: edge.mode, kind: 'alias' });

  const edgeMap = new Map<string, TokenEdge>();
  for (const edge of [...aliasEdges, ...usageEdges.map((item) => ({ ...item, kind: 'usage' as const, mode: 'all' as const }))]) {
    if (!edge.from || !edge.to || edge.from === edge.to) continue;
    edgeMap.set(edgeKey(edge), edge);
  }
  const edges = [...edgeMap.values()].sort((a, b) => edgeKey(a).localeCompare(edgeKey(b)));

  const cycles: string[][] = [];
  const unresolved: Array<{ id: string; ref: string; mode: TokenMode }> = [];
  const memoLight = new Map<string, string | null>();
  const memoDark = new Map<string, string | null>();
  const nodes: TokenNode[] = [...drafts.values()]
    .map((draft) => {
      const light = draft.id.startsWith('usage:') ? draft.name : resolveValue(draft.id, 'light', drafts, [], cycles, unresolved, memoLight, cssIndex);
      const dark = draft.id.startsWith('usage:') ? draft.name : resolveValue(draft.id, 'dark', drafts, [], cycles, unresolved, memoDark, cssIndex);
      const issues: TokenNode['issues'] = [];
      if (cycles.some((path) => path.includes(draft.id))) issues.push('cycle');
      if (unresolved.some((item) => item.id === draft.id || item.ref === draft.id) || light == null || dark == null) {
        if (!draft.id.startsWith('usage:')) issues.push('unresolved');
      }
      return {
        id: draft.id,
        name: draft.name,
        tier: draft.tier,
        category: draft.category,
        raw: draft.raw,
        resolved: { light, dark },
        source: draft.source,
        line: draft.line,
        upstream: [] as string[],
        downstream: [] as string[],
        issues: [...new Set(issues)],
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id));

  const byId = new Map(nodes.map((node) => [node.id, node]));
  for (const edge of edges) {
    const from = byId.get(edge.from);
    const to = byId.get(edge.to);
    if (from && !from.downstream.includes(edge.to)) from.downstream.push(edge.to);
    if (to && byId.has(edge.from) && !to.upstream.includes(edge.from)) to.upstream.push(edge.from);
    if (!byId.has(edge.from) && to) {
      unresolved.push({ id: edge.to, ref: edge.from, mode: edge.mode ?? 'all' });
      if (!to.issues.includes('unresolved')) to.issues.push('unresolved');
    }
  }
  for (const node of nodes) {
    node.upstream.sort((a, b) => a.localeCompare(b));
    node.downstream.sort((a, b) => a.localeCompare(b));
  }

  const uniqueUnresolved = unresolved
    .filter((item, index, list) => list.findIndex((other) => other.id === item.id && other.ref === item.ref && other.mode === item.mode) === index)
    .sort((a, b) => `${a.id}|${a.ref}|${a.mode}`.localeCompare(`${b.id}|${b.ref}|${b.mode}`));

  const categories = [...new Set(nodes.map((node) => node.category))].sort((a, b) => a.localeCompare(b));
  return {
    nodes,
    edges,
    summary: {
      nodes: nodes.length,
      edges: edges.length,
      tiers: {
        foundation: nodes.filter((node) => node.tier === 'foundation').length,
        semantic: nodes.filter((node) => node.tier === 'semantic').length,
        component: nodes.filter((node) => node.tier === 'component').length,
      },
      categories,
      cycles: cycles.sort((a, b) => a.join('>').localeCompare(b.join('>'))),
      unresolved: uniqueUnresolved,
    },
  };
}
