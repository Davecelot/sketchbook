import { clear, el, svg } from './dom.js';

export interface EvidenceFinding {
  severity: 'error' | 'warning' | 'info';
  check: string;
  file: string | null;
  message: string;
  token?: string;
  fix: string | null;
}

export interface EvidenceState {
  filter: 'all' | 'error' | 'warning' | 'info';
  query: string;
  page: number;
  expanded: string | null;
}

export const EVIDENCE_PAGE_SIZE = 8;

export function emptyEvidenceState(): EvidenceState {
  return { filter: 'all', query: '', page: 1, expanded: null };
}

function visible(findings: EvidenceFinding[], state: EvidenceState): EvidenceFinding[] {
  const query = state.query.trim().toLowerCase();
  return findings.filter((item) => {
    if (state.filter !== 'all' && item.severity !== state.filter) return false;
    if (!query) return true;
    return `${item.check} ${item.file ?? ''} ${item.message} ${item.token ?? ''}`.toLowerCase().includes(query);
  });
}

function chart(findings: EvidenceFinding[]): SVGSVGElement {
  const counts = {
    error: findings.filter((item) => item.severity === 'error').length,
    warning: findings.filter((item) => item.severity === 'warning').length,
    info: findings.filter((item) => item.severity === 'info').length,
    pass: findings.length === 0 ? 1 : 0,
  };
  const total = Math.max(1, counts.error + counts.warning + counts.info + counts.pass);
  const board = svg('svg', { class: 'evidence-chart', viewBox: '0 0 320 120', role: 'img', 'aria-label': 'Evidence distribution' });
  const rows: Array<[string, number, string]> = [
    ['Pass', counts.pass, 'chart-pass'],
    ['Warn', counts.warning, 'chart-warn'],
    ['Fail', counts.error, 'chart-fail'],
    ['Info', counts.info, 'chart-info'],
  ];
  rows.forEach((row, index) => {
    const y = 12 + index * 26;
    const width = Math.round((row[1] / total) * 180);
    const label = svg('text', { x: '0', y: String(y + 12), class: 'chart-label' });
    label.textContent = row[0];
    const bar = svg('rect', { x: '52', y: String(y), width: String(Math.max(width, row[1] ? 4 : 0)), height: '16', rx: '3', class: row[2] });
    const value = svg('text', { x: String(60 + Math.max(width, 8)), y: String(y + 12), class: 'chart-value' });
    value.textContent = String(row[1]);
    board.append(label, bar, value);
  });
  return board;
}

export function mountEvidence(
  page: HTMLElement,
  findings: EvidenceFinding[],
  state: EvidenceState,
  redraw: () => void,
  extras: { onPreview: () => void; onAudit: () => void; onCheck: () => void },
): void {
  clear(page);
  const rows = visible(findings, state);
  const pages = Math.max(1, Math.ceil(rows.length / EVIDENCE_PAGE_SIZE));
  if (state.page > pages) state.page = pages;
  const start = (state.page - 1) * EVIDENCE_PAGE_SIZE;
  const slice = rows.slice(start, start + EVIDENCE_PAGE_SIZE);

  const head = el('div', { class: 'page-head' });
  const titles = el('div');
  titles.append(el('h1', {}, 'Evidence'), el('p', { class: 'lede' }, findings.length === 1 ? '1 live finding' : `${findings.length} live findings`));
  const actions = el('div', { class: 'page-actions' });
  const preview = el('button', { type: 'button', class: 'token-tab' }, 'Preview generate');
  const audit = el('button', { type: 'button', class: 'token-tab' }, 'Run audit-css');
  preview.addEventListener('click', extras.onPreview);
  audit.addEventListener('click', extras.onAudit);
  actions.append(preview, audit);
  head.append(titles, actions);
  page.append(head);
  page.append(chart(findings));

  const toolbar = el('div', { class: 'token-toolbar decisions-toolbar' });
  const search = el('input', { type: 'search', class: 'token-search', placeholder: 'Filter evidence…', value: state.query });
  search.addEventListener('input', () => {
    state.query = search.value;
    state.page = 1;
    redraw();
  });
  const pills = el('div', { class: 'token-pills' });
  for (const filter of [
    ['all', 'All'],
    ['error', 'Fail'],
    ['warning', 'Warn'],
    ['info', 'Info'],
  ] as const) {
    const btn = el('button', { type: 'button', class: `token-pill${state.filter === filter[0] ? ' active' : ''}` }, filter[1]);
    btn.addEventListener('click', () => {
      state.filter = filter[0];
      state.page = 1;
      redraw();
    });
    pills.append(btn);
  }
  toolbar.append(search, pills);
  page.append(toolbar);

  if (!findings.length) {
    const empty = el('p', { class: 'meta' }, 'Run sketchbook check to collect evidence for this workspace.');
    const run = el('button', { type: 'button', class: 'token-tab active' }, 'Run sketchbook check');
    run.addEventListener('click', extras.onCheck);
    page.append(empty, run);
    return;
  }
  if (!rows.length) {
    page.append(el('p', { class: 'meta' }, 'No findings match this filter.'));
    return;
  }

  for (const [index, finding] of slice.entries()) {
    const id = `${finding.check}-${start + index}`;
    const row = el('div', { class: 'finding' });
    const summary = el('button', { type: 'button', class: 'attention-summary evidence-summary' });
    summary.append(el('span', {}, finding.message), el('span', { class: 'meta' }, `${finding.severity} · ${finding.check}`));
    summary.addEventListener('click', () => {
      state.expanded = state.expanded === id ? null : id;
      redraw();
    });
    row.append(summary);
    if (state.expanded === id) {
      const facts = el('div', { class: 'facts', style: 'display:block' });
      facts.append(el('p', { class: 'meta' }, `Token ${finding.token ?? '—'} · ${finding.file ?? 'workspace'}`));
      facts.append(el('p', {}, finding.fix ?? 'No suggested fix.'));
      row.append(facts);
    }
    page.append(row);
  }

  const pager = el('div', { class: 'evidence-pager' });
  const prev = el('button', { type: 'button', class: 'token-tab' }, 'Previous');
  const next = el('button', { type: 'button', class: 'token-tab' }, 'Next');
  prev.disabled = state.page <= 1;
  next.disabled = state.page >= pages;
  prev.addEventListener('click', () => {
    state.page = Math.max(1, state.page - 1);
    redraw();
  });
  next.addEventListener('click', () => {
    state.page = Math.min(pages, state.page + 1);
    redraw();
  });
  pager.append(prev, el('span', { class: 'meta' }, `Page ${state.page} of ${pages}`), next);
  page.append(pager);
}
