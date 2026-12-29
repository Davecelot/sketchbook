import { clampPan } from '../shared/pan.js';
import type { TokenGraph, TokenNode, TokenTier } from '../shared/token-graph.js';
import { clear, el, safeCssColor, shortValue, svg } from './dom.js';

const TIERS: TokenTier[] = ['foundation', 'semantic', 'component'];
const NODE_W_MIN = 228;
const GUTTER = 120;
const ROW = 34;
const GAP = 6;
const NODE_H = 32;

export interface TokenMapState {
  graph: TokenGraph | null;
  error: string | null;
  tab: 'map' | 'files';
  category: string;
  query: string;
  selected: string | null;
  hover: string | null;
  zoom: number;
  panX: number;
  panY: number;
  showUnreferenced: Record<TokenTier, boolean>;
  showMoreDown: boolean;
  mobileTier: TokenTier | null;
  pendingFit: boolean;
  file: { path: string; text: string } | null;
  draft: string | null;
  preview: { before: string; after: string } | null;
  saveError: string | null;
}

export function emptyTokenMapState(): TokenMapState {
  return {
    graph: null,
    error: null,
    tab: 'map',
    category: 'color',
    query: '',
    selected: null,
    hover: null,
    zoom: 1,
    panX: 24,
    panY: 16,
    showUnreferenced: { foundation: false, semantic: false, component: false },
    showMoreDown: false,
    mobileTier: 'foundation',
    pendingFit: true,
    file: null,
    draft: null,
    preview: null,
    saveError: null,
  };
}

function currentMode(): 'light' | 'dark' {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

function lineage(graph: TokenGraph, id: string): Set<string> {
  const byId = new Map(graph.nodes.map((node) => [node.id, node]));
  const seen = new Set<string>([id]);
  const walk = (next: string, dir: 'upstream' | 'downstream') => {
    const node = byId.get(next);
    if (!node) return;
    for (const item of node[dir]) {
      if (seen.has(item)) continue;
      seen.add(item);
      walk(item, dir);
    }
  };
  walk(id, 'upstream');
  walk(id, 'downstream');
  return seen;
}

function matchesQuery(node: TokenNode, query: string): boolean {
  if (!query) return true;
  const hay = `${node.name} ${node.id} ${node.resolved.light ?? ''} ${node.resolved.dark ?? ''}`.toLowerCase();
  return hay.includes(query);
}

function visibleNodes(state: TokenMapState): TokenNode[] {
  const graph = state.graph;
  if (!graph) return [];
  const query = state.query.trim().toLowerCase();
  const selectedLineage = state.selected ? lineage(graph, state.selected) : null;
  const queryHits = new Set(graph.nodes.filter((node) => matchesQuery(node, query)).map((node) => node.id));
  const queryLineage = new Set<string>();
  if (query) {
    for (const id of queryHits) for (const item of lineage(graph, id)) queryLineage.add(item);
  }
  return graph.nodes.filter((node) => {
    if (node.category === 'usage') return state.category === 'all';
    if (state.category !== 'all' && node.category !== state.category) {
      if (!(selectedLineage?.has(node.id) || queryLineage.has(node.id))) return false;
    }
    const referenced = node.upstream.length + node.downstream.length > 0;
    if (!referenced && !state.showUnreferenced[node.tier] && state.category !== 'all') return false;
    if (!referenced && !state.showUnreferenced[node.tier] && !query) return false;
    return true;
  });
}

function orderTier(nodes: TokenNode[], graph: TokenGraph, tier: TokenTier, neighborY: Map<string, number>): TokenNode[] {
  const list = nodes.filter((node) => node.tier === tier);
  const scored = list.map((node, index) => {
    const neigh = [...node.upstream, ...node.downstream].map((id) => neighborY.get(id)).filter((value): value is number => value !== undefined);
    const bary = neigh.length ? neigh.reduce((sum, value) => sum + value, 0) / neigh.length : index;
    return { node, bary, index };
  });
  scored.sort((a, b) => a.bary - b.bary || a.node.name.localeCompare(b.node.name) || a.index - b.index);
  return scored.map((item) => item.node);
}

function nodeWidth(nodes: TokenNode[]): number {
  const longest = nodes.reduce((max, node) => Math.max(max, displayName(node).length), 8);
  return Math.max(NODE_W_MIN, 34 + Math.ceil(longest * 7.2) + 78);
}

function layout(state: TokenMapState): { nodes: Array<TokenNode & { x: number; y: number }>; hidden: Record<TokenTier, number>; width: number; height: number; nodeW: number } {
  const graph = state.graph;
  const hidden: Record<TokenTier, number> = { foundation: 0, semantic: 0, component: 0 };
  if (!graph) return { nodes: [], hidden, width: 0, height: 0, nodeW: NODE_W_MIN };
  const visible = visibleNodes(state);
  const nodeW = nodeWidth(visible);
  for (const tier of TIERS) {
    hidden[tier] = graph.nodes.filter((node) => node.tier === tier && node.category !== 'usage' && node.upstream.length + node.downstream.length === 0).length;
  }
  const neighborY = new Map<string, number>();
  const placed: Array<TokenNode & { x: number; y: number }> = [];
  TIERS.forEach((tier, column) => {
    const ordered = orderTier(visible, graph, tier, neighborY);
    ordered.forEach((node, row) => {
      const x = 16 + column * (nodeW + GUTTER);
      const y = 44 + row * (ROW + GAP);
      neighborY.set(node.id, y);
      placed.push({ ...node, x, y });
    });
  });
  const width = 16 + TIERS.length * nodeW + (TIERS.length - 1) * GUTTER + 16;
  const height = Math.max(240, 64 + Math.max(...TIERS.map((tier) => visible.filter((node) => node.tier === tier).length), 1) * (ROW + GAP));
  return { nodes: placed, hidden, width, height, nodeW };
}

function bezier(x1: number, y1: number, x2: number, y2: number): string {
  const dx = Math.max(40, (x2 - x1) / 2);
  return `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
}

function displayName(node: TokenNode): string {
  if (node.tier === 'component' || node.id.startsWith('usage:')) return node.name;
  const parts = node.name.split('.');
  if (parts.length > 1) return parts.slice(1).join('.');
  return node.name;
}

function fitCanvas(state: TokenMapState, laidWidth: number, available: number): void {
  const width = Math.max(available - 8, 240);
  state.zoom = Math.min(1, Math.max(0.35, width / Math.max(laidWidth, 1)));
  state.panX = 8;
  state.panY = 8;
}

function applyClamp(state: TokenMapState, laid: { width: number; height: number }): void {
  const next = clampPan(state.panX, state.panY, laid.width, laid.height, state.zoom);
  state.panX = next.panX;
  state.panY = next.panY;
}

function syncBoard(board: SVGSVGElement, world: SVGGElement, laid: { width: number; height: number }, state: TokenMapState): void {
  applyClamp(state, laid);
  world.setAttribute('transform', `translate(${state.panX} ${state.panY}) scale(${state.zoom})`);
  const nextW = Math.ceil(laid.width * state.zoom + Math.max(state.panX, 0) + 8);
  const nextH = Math.ceil(laid.height * state.zoom + Math.max(state.panY, 0) + 8);
  board.setAttribute('width', String(nextW));
  board.setAttribute('height', String(nextH));
  board.setAttribute('viewBox', `0 0 ${nextW} ${nextH}`);
}

function paintHover(
  board: SVGSVGElement,
  graph: TokenGraph,
  hoverId: string | null,
  selectedId: string | null,
  query: string,
  queryLineage: Set<string>,
): void {
  if (selectedId) return;
  const hoverNode = hoverId ? graph.nodes.find((node) => node.id === hoverId) : null;
  for (const group of board.querySelectorAll<SVGGElement>('.token-node')) {
    const id = group.getAttribute('data-id');
    if (!id) continue;
    const node = graph.nodes.find((item) => item.id === id);
    const queryDim = Boolean(query && node && !queryLineage.has(id) && !matchesQuery(node, query));
    if (!hoverId) {
      if (queryDim) group.setAttribute('opacity', '0.32');
      else group.removeAttribute('opacity');
      continue;
    }
    const related = id === hoverId || hoverNode?.upstream.includes(id) || hoverNode?.downstream.includes(id);
    if (related) group.removeAttribute('opacity');
    else group.setAttribute('opacity', '0.32');
  }
  for (const path of board.querySelectorAll<SVGPathElement>('[data-from]')) {
    const from = path.getAttribute('data-from');
    const to = path.getAttribute('data-to');
    if (hoverId && (from === hoverId || to === hoverId)) path.setAttribute('class', 'edge-hover');
    else path.setAttribute('class', path.getAttribute('data-rest') ?? 'edge-rest');
  }
}

export function renderTokenInspector(host: HTMLElement, state: TokenMapState, onJump: (id: string) => void, onClose: () => void, onFiles: (path: string) => void): void {
  clear(host);
  const graph = state.graph;
  const node = graph?.nodes.find((item) => item.id === state.selected);
  if (!node || !graph) return;
  const mode = currentMode();
  const head = el('div', { class: 'drawer-head' });
  const title = el('div', { class: 'token-inspect-title' });
  const swatch = el('span', { class: 'token-swatch' });
  const color = safeCssColor(node.resolved[mode]);
  if (color) swatch.style.background = color;
  else swatch.textContent = (node.category[0] ?? 't').toUpperCase();
  const nameBtn = el('button', { type: 'button', class: 'token-copy', title: node.name }, node.name);
  nameBtn.addEventListener('click', () => void navigator.clipboard?.writeText(node.name));
  title.append(swatch, nameBtn, el('span', { class: 'meta' }, node.tier));
  const close = el('button', { type: 'button', class: 'icon-close', 'aria-label': 'Close inspector' }, '×');
  close.addEventListener('click', onClose);
  head.append(title, close);
  host.append(head);

  const table = el('table', { class: 'token-modes' });
  const body = el('tbody');
  for (const key of ['light', 'dark'] as const) {
    const row = el('tr');
    row.append(el('th', {}, key === 'light' ? 'Light' : 'Dark'), el('td', { class: 'num' }, node.resolved[key] ?? '—'));
    body.append(row);
  }
  table.append(body);
  host.append(table);

  const source = el('p', { class: 'meta token-source' });
  const sourceBtn = el('button', { type: 'button', class: 'text-link token-source-link' });
  sourceBtn.append(el('span', {}, node.source));
  if (node.line) sourceBtn.append(el('span', { class: 'line-ref' }, `:${node.line}`));
  sourceBtn.addEventListener('click', () => onFiles(node.source));
  source.append(sourceBtn);
  host.append(source);

  host.append(el('h3', { class: 'inspect-label' }, 'Upstream chain'));
  const up = el('div', { class: 'inspect-list' });
  const chain = [...node.upstream];
  if (!chain.length) up.append(el('p', { class: 'meta' }, 'Raw value'));
  for (const id of chain) {
    const item = graph.nodes.find((entry) => entry.id === id);
    const btn = el('button', { type: 'button', class: 'inspect-jump' }, item?.name ?? id);
    btn.addEventListener('click', () => onJump(id));
    up.append(btn);
  }
  host.append(up);

  host.append(el('h3', { class: 'inspect-label' }, 'Downstream dependents'));
  const down = el('div', { class: 'inspect-list' });
  const deps = node.downstream;
  const shown = state.showMoreDown ? deps : deps.slice(0, 12);
  if (!deps.length) down.append(el('p', { class: 'meta' }, 'None'));
  for (const id of shown) {
    const item = graph.nodes.find((entry) => entry.id === id);
    const btn = el('button', { type: 'button', class: 'inspect-jump' }, item?.name ?? id);
    btn.addEventListener('click', () => onJump(id));
    down.append(btn);
  }
  if (deps.length > 12 && !state.showMoreDown) {
    const more = el('button', { type: 'button', class: 'text-link' }, `Show ${deps.length - 12} more`);
    more.addEventListener('click', () => {
      state.showMoreDown = true;
      renderTokenInspector(host, state, onJump, onClose, onFiles);
    });
    down.append(more);
  }
  host.append(down);

  if (node.issues.length) {
    host.append(el('h3', { class: 'inspect-label' }, 'Warnings'));
    const warn = el('div', { class: 'inspect-warn' });
    if (node.issues.includes('unresolved')) warn.append(el('p', {}, 'missing'));
    if (node.issues.includes('cycle')) {
      const path = graph.summary.cycles.find((item) => item.includes(node.id));
      warn.append(el('p', {}, path ? `cycle ${path.join(' → ')}` : 'cycle'));
    }
    host.append(warn);
  }
}

export function mountTokenMap(
  page: HTMLElement,
  files: string[],
  state: TokenMapState,
  redraw: () => void,
  openInspector: () => void,
  openFile: (path: string) => void,
  actions: {
    exportTokens: (format: 'json' | 'css') => void;
    previewSave: (path: string, text: string) => void;
    confirmSave: () => void;
    cancelPreview: () => void;
  } = {
    exportTokens: () => undefined,
    previewSave: () => undefined,
    confirmSave: () => undefined,
    cancelPreview: () => undefined,
  },
): void {
  clear(page);
  const mapReady = Boolean(state.graph && state.graph.nodes.length && !state.error);
  const tab = mapReady ? state.tab : 'files';
  const head = el('div', { class: 'page-head tokens-head' });
  const titles = el('div');
  titles.append(el('h1', {}, 'Tokens'), el('p', { class: 'lede' }, tab === 'map' ? 'Alias graph from foundation to component.' : 'Edit token files in this workspace, then export JSON or CSS.'));
  const exportBar = el('div', { class: 'token-export' });
  const exportJson = el('button', { type: 'button', class: 'token-tab' }, 'Export JSON');
  const exportCss = el('button', { type: 'button', class: 'token-tab' }, 'Export CSS');
  exportJson.addEventListener('click', () => actions.exportTokens('json'));
  exportCss.addEventListener('click', () => actions.exportTokens('css'));
  exportBar.append(exportJson, exportCss);
  const toggle = el('div', { class: 'theme-switch token-tabs', role: 'tablist', 'aria-label': 'Tokens view' });
  for (const item of ['map', 'files'] as const) {
    const btn = el('button', { type: 'button', class: `token-tab${tab === item ? ' active' : ''}`, 'aria-pressed': tab === item ? 'true' : 'false' }, item === 'map' ? 'Map' : 'Files');
    btn.addEventListener('click', () => {
      state.tab = item;
      if (item === 'map') state.pendingFit = true;
      redraw();
    });
    toggle.append(btn);
  }
  head.append(titles, exportBar, toggle);
  page.append(head);

  if (!mapReady && state.tab === 'map') {
    page.append(el('p', { class: 'meta' }, state.error ? 'Token map failed to load. Showing files.' : 'Token map is empty. Showing files.'));
  }

  if (tab === 'files') {
    if (state.file) {
      const back = el('button', { type: 'button', class: 'text-link file-back' }, '← All files');
      back.addEventListener('click', () => {
        state.file = null;
        redraw();
      });
      page.append(back);
      page.append(el('p', { class: 'meta token-source' }, state.file.path));
      if (state.preview) {
        page.append(el('p', { class: 'meta' }, 'Review the token change before saving.'));
        const diff = el('div', { class: 'diff token-diff' });
        const before = state.preview.before.split('\n');
        const after = state.preview.after.split('\n');
        const max = Math.max(before.length, after.length);
        for (let i = 0; i < max; i += 1) {
          if (before[i] === after[i]) continue;
          if (before[i] !== undefined) diff.append(el('div', { class: 'del' }, `−${before[i]}`));
          if (after[i] !== undefined) diff.append(el('div', { class: 'add' }, `+${after[i]}`));
        }
        page.append(diff);
        const row = el('div', { class: 'page-actions' });
        const cancel = el('button', { type: 'button', class: 'token-tab' }, 'Cancel');
        const save = el('button', { type: 'button', class: 'token-tab active' }, 'Confirm save');
        cancel.addEventListener('click', () => actions.cancelPreview());
        save.addEventListener('click', () => actions.confirmSave());
        row.append(cancel, save);
        page.append(row);
        return;
      }
      const editor = el('textarea', { class: 'token-editor', spellcheck: 'false' });
      editor.value = state.draft ?? state.file.text;
      editor.addEventListener('input', () => {
        state.draft = editor.value;
      });
      page.append(editor);
      if (state.saveError) page.append(el('p', { class: 'add-error' }, state.saveError));
      const save = el('button', { type: 'button', class: 'token-tab active' }, 'Preview save');
      save.addEventListener('click', () => actions.previewSave(state.file?.path ?? '', editor.value));
      page.append(save);
      return;
    }
    if (!files.length) {
      page.append(el('p', { class: 'meta' }, 'Add token files under spec/tokens.'));
      return;
    }
    const list = el('ul', { class: 'plain-list' });
    for (const name of files) {
      const item = el('li');
      const btn = el('button', { type: 'button', class: 'file-row' });
      btn.append(el('code', {}, name));
      btn.addEventListener('click', () => openFile(name.startsWith('spec/') ? name : `spec/tokens/${name}`));
      item.append(btn);
      list.append(item);
    }
    page.append(list);
    return;
  }

  const graph = state.graph;
  if (!graph) return;
  const toolbar = el('div', { class: 'token-toolbar' });
  const toolbarRow = el('div', { class: 'token-toolbar-row' });
  const search = el('input', { type: 'search', class: 'token-search', placeholder: 'Search tokens…', value: state.query });
  search.addEventListener('input', () => {
    state.query = search.value;
    redraw();
  });
  const pills = el('div', { class: 'token-pills' });
  const categories = ['color', ...graph.summary.categories.filter((item) => item !== 'color' && item !== 'usage')];
  for (const category of ['all', ...categories]) {
    if (category !== 'all' && !graph.summary.categories.includes(category) && category !== 'color') continue;
    if (category === 'color' && !graph.summary.categories.includes('color') && graph.nodes.every((node) => node.category !== 'color')) continue;
    const btn = el('button', { type: 'button', class: `token-pill${state.category === category ? ' active' : ''}` }, category === 'all' ? 'All' : category[0]?.toUpperCase() + category.slice(1));
    btn.addEventListener('click', () => {
      state.category = category;
      state.pendingFit = true;
      redraw();
    });
    pills.append(btn);
  }
  const zoom = el('div', { class: 'token-zoom' });
  const minus = el('button', { type: 'button' }, '−');
  const reset = el('button', { type: 'button', class: 'token-zoom-label' }, `${Math.round(state.zoom * 100)}%`);
  const plus = el('button', { type: 'button' }, '+');
  const fit = el('button', { type: 'button' }, 'Fit');
  minus.addEventListener('click', () => {
    state.zoom = Math.max(0.4, state.zoom - 0.1);
    redraw();
  });
  plus.addEventListener('click', () => {
    state.zoom = Math.min(2.4, state.zoom + 0.1);
    redraw();
  });
  reset.addEventListener('click', () => {
    state.zoom = 1;
    redraw();
  });
  fit.addEventListener('click', () => {
    state.pendingFit = true;
    redraw();
  });
  zoom.append(minus, reset, plus, fit);
  toolbarRow.append(search, zoom);
  toolbar.append(toolbarRow, pills);
  if (state.query.trim()) {
    const count = graph.nodes.filter((node) => matchesQuery(node, state.query.trim().toLowerCase())).length;
    toolbar.append(el('span', { class: 'meta' }, `${count} matches`));
  }
  page.append(toolbar);
  pills.scrollLeft = 0;

  const mobile = window.matchMedia('(max-width: 639px)').matches;
  if (mobile) {
    mountMobileList(page, state, redraw, openInspector);
    return;
  }

  const scroller = el('div', { class: 'token-scroll' });
  const laid = layout(state);
  page.append(scroller);
  const measure = () => scroller.getBoundingClientRect().width || document.querySelector('.main')?.getBoundingClientRect().width || window.innerWidth;
  const shouldFit = state.pendingFit;
  if (shouldFit) {
    fitCanvas(state, laid.width, measure());
    state.pendingFit = false;
    reset.textContent = `${Math.round(state.zoom * 100)}%`;
  }
  const fittedW = Math.ceil(laid.width * state.zoom + Math.max(state.panX, 0) + 8);
  const fittedH = Math.ceil(laid.height * state.zoom + Math.max(state.panY, 0) + 8);
  const board = svg('svg', {
    class: 'token-svg',
    width: String(fittedW),
    height: String(fittedH),
    viewBox: `0 0 ${fittedW} ${fittedH}`,
    role: 'img',
    'aria-label': 'Token map',
  });
  const world = svg('g', { transform: `translate(${state.panX} ${state.panY}) scale(${state.zoom})` });
  TIERS.forEach((tier, column) => {
    const label = svg('text', { x: String(16 + column * (laid.nodeW + GUTTER)), y: '18', class: 'token-col' });
    label.textContent = tier[0]?.toUpperCase() + tier.slice(1);
    world.append(label);
  });
  const edgeLayer = svg('g', { class: 'token-edges' });
  const nodeLayer = svg('g', { class: 'token-nodes' });
  const activeLayer = svg('g', { class: 'token-active-edges' });
  const selectedLayer = svg('g', { class: 'token-selected' });
  const byId = new Map(laid.nodes.map((node) => [node.id, node]));
  const visibleEdges = graph.edges.filter((edge) => byId.has(edge.from) && byId.has(edge.to));
  const hideRest = visibleEdges.length > 80;
  const hoverId = state.hover;
  const selectedId = state.selected;
  const selectedNode = selectedId ? graph.nodes.find((node) => node.id === selectedId) ?? null : null;
  const selectedLineage = selectedId ? lineage(graph, selectedId) : null;
  const query = state.query.trim().toLowerCase();
  const queryLineage = new Set<string>();
  if (query) {
    for (const node of graph.nodes.filter((item) => matchesQuery(item, query))) {
      for (const id of lineage(graph, node.id)) queryLineage.add(id);
    }
  }

  const drawEdge = (edge: (typeof visibleEdges)[number], layer: SVGGElement, active: boolean) => {
    const from = byId.get(edge.from);
    const to = byId.get(edge.to);
    if (!from || !to) return;
    const rest = hideRest && !active ? 'edge-hidden' : 'edge-rest';
    const path = svg('path', {
      d: bezier(from.x + laid.nodeW, from.y + NODE_H / 2, to.x, to.y + NODE_H / 2),
      fill: 'none',
      'data-from': edge.from,
      'data-to': edge.to,
      'data-rest': rest,
    });
    if (active && selectedId && selectedLineage) {
      const goingUp = Boolean(
        selectedLineage.has(edge.from) &&
          selectedLineage.has(edge.to) &&
          TIERS.indexOf(from.tier) < TIERS.indexOf(selectedNode?.tier ?? to.tier) &&
          TIERS.indexOf(to.tier) <= TIERS.indexOf(selectedNode?.tier ?? to.tier),
      );
      if (selectedLineage.has(edge.from) && selectedLineage.has(edge.to)) {
        path.setAttribute('class', goingUp ? 'edge-up' : 'edge-down');
      } else {
        path.setAttribute('class', 'edge-dim');
      }
    } else if (hoverId && (edge.from === hoverId || edge.to === hoverId)) {
      path.setAttribute('class', 'edge-hover');
    } else {
      path.setAttribute('class', rest);
    }
    layer.append(path);
  };

  for (const edge of visibleEdges) drawEdge(edge, selectedId ? activeLayer : edgeLayer, Boolean(selectedId));

  let clipIndex = 0;
  for (const node of laid.nodes) {
    const group = svg('g', { class: 'token-node', transform: `translate(${node.x} ${node.y})`, tabindex: '0', 'data-id': node.id });
    const dim = (selectedId && !selectedLineage?.has(node.id)) || (query && !queryLineage.has(node.id) && !matchesQuery(node, query));
    if (dim) group.setAttribute('opacity', selectedId ? '0.24' : '0.32');
    else if (hoverId && hoverId !== node.id && !graph.nodes.find((item) => item.id === hoverId)?.upstream.includes(node.id) && !graph.nodes.find((item) => item.id === hoverId)?.downstream.includes(node.id)) {
      group.setAttribute('opacity', '0.32');
    }
    const rect = svg('rect', {
      width: String(laid.nodeW),
      height: String(NODE_H),
      rx: '6',
      class: `token-rect${node.issues.length ? ' bad' : ''}${selectedId === node.id ? ' selected' : ''}`,
    });
    const swatch = svg('rect', { x: '8', y: '10', width: '12', height: '12', rx: '3', class: 'token-swatch-svg' });
    const color = safeCssColor(node.resolved[currentMode()]);
    if (color) swatch.setAttribute('fill', color);
    else swatch.setAttribute('fill', 'transparent');
    const glyph = svg('text', { x: '14', y: '20', class: 'token-glyph' });
    if (!color) glyph.textContent = (node.category[0] ?? 't').toUpperCase();
    clipIndex += 1;
    const clipId = `token-clip-${clipIndex}`;
    const clip = svg('clipPath', { id: clipId });
    clip.append(svg('rect', { x: '26', y: '4', width: String(laid.nodeW - 108), height: '24' }));
    const label = svg('text', { x: '26', y: '20', class: 'token-name', 'clip-path': `url(#${clipId})` });
    label.textContent = displayName(node);
    label.setAttribute('title', node.name);
    const value = svg('text', { x: String(laid.nodeW - 8), y: '20', class: 'token-value', 'text-anchor': 'end' });
    value.textContent = node.issues.includes('cycle') ? 'cycle' : node.issues.includes('unresolved') ? 'missing' : shortValue(node.resolved[currentMode()]);
    const title = svg('title');
    title.textContent = node.name;
    group.append(clip, rect, swatch, glyph, label, value, title);
    group.addEventListener('mouseenter', () => {
      state.hover = node.id;
      paintHover(board, graph, node.id, state.selected, query, queryLineage);
    });
    group.addEventListener('mouseleave', () => {
      state.hover = null;
      paintHover(board, graph, null, state.selected, query, queryLineage);
    });
    group.addEventListener('click', () => {
      state.selected = node.id;
      state.showMoreDown = false;
      state.pendingFit = true;
      openInspector();
      redraw();
    });
    nodeLayer.append(group);
    if (selectedId === node.id) {
      const clone = group.cloneNode(true) as SVGGElement;
      const cloneClip = clone.querySelector('clipPath');
      if (cloneClip) {
        const cloneId = `${clipId}-sel`;
        cloneClip.setAttribute('id', cloneId);
        clone.querySelector('.token-name')?.setAttribute('clip-path', `url(#${cloneId})`);
      }
      selectedLayer.append(clone);
    }
  }

  world.append(edgeLayer, nodeLayer, activeLayer, selectedLayer);
  board.append(world);
  scroller.append(board);
  if (shouldFit) {
    requestAnimationFrame(() => {
      fitCanvas(state, laid.width, measure());
      reset.textContent = `${Math.round(state.zoom * 100)}%`;
      syncBoard(board, world, laid, state);
    });
  }
  for (const tier of TIERS) {
    if (!laid.hidden[tier] || state.showUnreferenced[tier]) continue;
    const note = el('button', { type: 'button', class: 'hidden-note token-unref' }, `+${laid.hidden[tier]} unreferenced · Show`);
    note.addEventListener('click', () => {
      state.showUnreferenced[tier] = true;
      redraw();
    });
    scroller.append(note);
  }

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  scroller.addEventListener('pointerdown', (event) => {
    if ((event.target as Element).closest('.token-node')) return;
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    scroller.setPointerCapture(event.pointerId);
  });
  scroller.addEventListener('pointermove', (event) => {
    if (!dragging) return;
    state.panX += event.clientX - lastX;
    state.panY += event.clientY - lastY;
    lastX = event.clientX;
    lastY = event.clientY;
    syncBoard(board, world, laid, state);
  });
  scroller.addEventListener('pointerup', () => {
    dragging = false;
  });
  scroller.addEventListener(
    'wheel',
    (event) => {
      if (!(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      state.zoom = Math.min(2.4, Math.max(0.4, state.zoom + (event.deltaY > 0 ? -0.08 : 0.08)));
      syncBoard(board, world, laid, state);
      reset.textContent = `${Math.round(state.zoom * 100)}%`;
    },
    { passive: false },
  );
}

function mountMobileList(page: HTMLElement, state: TokenMapState, redraw: () => void, openInspector: () => void): void {
  const graph = state.graph;
  if (!graph) return;
  const visible = visibleNodes(state);
  for (const tier of TIERS) {
    const wrap = el('section', { class: 'token-mobile-tier' });
    const open = state.mobileTier === tier;
    const trigger = el('button', { type: 'button', class: 'token-mobile-trigger' }, `${tier[0]?.toUpperCase()}${tier.slice(1)}`);
    trigger.addEventListener('click', () => {
      state.mobileTier = open ? null : tier;
      redraw();
    });
    wrap.append(trigger);
    if (open) {
      for (const node of visible.filter((item) => item.tier === tier)) {
        const row = el('button', { type: 'button', class: 'token-mobile-row' });
        const swatch = el('span', { class: 'token-swatch' });
        const color = safeCssColor(node.resolved[currentMode()]);
        if (color) swatch.style.background = color;
        row.append(swatch, el('span', { class: 'token-mobile-name' }, node.name), el('span', { class: 'meta' }, shortValue(node.resolved[currentMode()])), el('span', { class: 'meta' }, `↑${node.upstream.length} ↓${node.downstream.length}`));
        row.addEventListener('click', () => {
          state.selected = node.id;
          openInspector();
          redraw();
        });
        wrap.append(row);
      }
    }
    page.append(wrap);
  }
}

export function focusToken(state: TokenMapState, id: string): void {
  state.selected = id;
  state.showMoreDown = false;
  state.pendingFit = true;
}
