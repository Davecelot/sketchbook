import type { DecisionRecord } from '../shared/decisions.js';
import { appendInline, appendMarkdown, clear, el } from './dom.js';

export interface DecisionsState {
  records: DecisionRecord[];
  query: string;
  filter: 'all' | 'evidence' | 'unlinked';
  selected: string | null;
}

export function emptyDecisionsState(): DecisionsState {
  return { records: [], query: '', filter: 'all', selected: null };
}

function hasEvidence(record: DecisionRecord): boolean {
  return record.components.length + record.files.length + record.findings.length > 0;
}

function counts(record: DecisionRecord): string {
  const parts: string[] = [];
  if (record.components.length) parts.push(`${record.components.length} component${record.components.length === 1 ? '' : 's'}`);
  const tests = record.files.filter((item) => item.path.includes('playwright/') || item.path.includes('.spec.') || item.path.includes('test')).length;
  if (tests) parts.push(`${tests} test${tests === 1 ? '' : 's'}`);
  else if (record.files.length) parts.push(`${record.files.length} file${record.files.length === 1 ? '' : 's'}`);
  if (record.findings.length) parts.push(`${record.findings.length} finding${record.findings.length === 1 ? '' : 's'}`);
  return parts.join(' · ');
}

function visible(state: DecisionsState): DecisionRecord[] {
  const query = state.query.trim().toLowerCase();
  return state.records.filter((record) => {
    if (state.filter === 'evidence' && !hasEvidence(record)) return false;
    if (state.filter === 'unlinked' && hasEvidence(record)) return false;
    if (!query) return true;
    return `${record.id} ${record.title} ${record.date} ${record.rationale}`.toLowerCase().includes(query);
  });
}

export function mountDecisions(page: HTMLElement, state: DecisionsState, redraw: () => void, openInspector: () => void): void {
  clear(page);
  const rows = visible(state);
  const head = el('div', { class: 'page-head' });
  const titles = el('div');
  titles.append(el('h1', {}, 'Decisions'), el('p', { class: 'lede' }, `${rows.length} of ${state.records.length} entries from spec/decisions/DECISIONS.md, newest first.`));
  head.append(titles);
  page.append(head);

  const toolbar = el('div', { class: 'token-toolbar decisions-toolbar' });
  const search = el('input', { type: 'search', class: 'token-search', placeholder: 'Search decisions…', value: state.query });
  search.addEventListener('input', () => {
    state.query = search.value;
    redraw();
  });
  const pills = el('div', { class: 'token-pills' });
  for (const filter of [
    ['all', 'All'],
    ['evidence', 'With evidence'],
    ['unlinked', 'Unlinked'],
  ] as const) {
    const btn = el('button', { type: 'button', class: `token-pill${state.filter === filter[0] ? ' active' : ''}` }, filter[1]);
    btn.addEventListener('click', () => {
      state.filter = filter[0];
      redraw();
    });
    pills.append(btn);
  }
  toolbar.append(search, pills);
  page.append(toolbar);

  if (!rows.length) {
    page.append(el('p', { class: 'meta' }, state.records.length ? 'No decisions match this filter.' : 'Record decisions in spec/decisions/DECISIONS.md.'));
    return;
  }
  const list = el('div', { class: 'decision-list' });
  for (const record of rows) {
    const row = el('button', { type: 'button', class: `decision-row${state.selected === record.id ? ' active' : ''}` });
    const title = el('span', { class: 'decision-title' });
    appendInline(title, record.title);
    row.append(el('span', { class: 'tag' }, record.id), el('span', { class: 'meta' }, record.date), title);
    const extra = counts(record);
    if (extra) row.append(el('span', { class: 'meta' }, extra));
    row.addEventListener('click', () => {
      state.selected = record.id;
      openInspector();
      redraw();
    });
    list.append(row);
  }
  page.append(list);
}

export function renderDecisionInspector(
  host: HTMLElement,
  state: DecisionsState,
  onClose: () => void,
  onComponent: (slug: string) => void,
): void {
  clear(host);
  const record = state.records.find((item) => item.id === state.selected);
  if (!record) return;
  const head = el('div', { class: 'drawer-head' });
  head.append(el('strong', {}, record.id));
  const close = el('button', { type: 'button', class: 'icon-close', 'aria-label': 'Close inspector' }, '×');
  close.addEventListener('click', onClose);
  head.append(close);
  host.append(head);
  const title = el('p', { class: 'decision-inspect-title' });
  appendInline(title, record.title);
  host.append(title);
  host.append(el('p', { class: 'meta' }, `${record.date}${record.status ? ` · ${record.status}` : ''}`));
  host.append(el('p', { class: 'meta token-source' }, `${record.source}:${record.line}`));
  const linked = hasEvidence(record);
  if (!linked) {
    host.append(el('p', { class: 'meta' }, 'No linked components, tests, or live findings found yet'));
  } else {
    host.append(el('h3', { class: 'inspect-label' }, 'Linked components'));
    const comps = el('div', { class: 'inspect-list' });
    if (!record.components.length) comps.append(el('p', { class: 'meta' }, 'None'));
    for (const component of record.components) {
      const btn = el('button', { type: 'button', class: 'inspect-jump' }, component.name);
      btn.addEventListener('click', () => onComponent(component.name));
      comps.append(btn);
    }
    host.append(comps);

    host.append(el('h3', { class: 'inspect-label' }, 'Linked tests & validation files'));
    const files = el('div', { class: 'inspect-list' });
    if (!record.files.length) files.append(el('p', { class: 'meta' }, 'None'));
    for (const file of record.files) {
      const row = el('div', { class: 'decision-file' });
      row.append(el('code', {}, file.path), el('span', { class: 'meta' }, file.reason));
      files.append(row);
    }
    host.append(files);

    host.append(el('h3', { class: 'inspect-label' }, 'Live check findings'));
    const findings = el('div', { class: 'inspect-list' });
    if (!record.findings.length) findings.append(el('p', { class: 'meta' }, 'None'));
    for (const finding of record.findings) {
      const row = el('div', { class: 'decision-file' });
      row.append(el('span', {}, finding.message), el('span', { class: 'meta' }, `${finding.label} · ${finding.check}`));
      findings.append(row);
    }
    host.append(findings);
  }

  const rationale = el('div', { class: 'decision-rationale md-body' });
  appendMarkdown(rationale, record.rationale);
  host.append(rationale);
  if (record.body) {
    const details = el('details', { class: 'decision-full', open: '' });
    details.append(el('summary', {}, 'Full entry'));
    const body = el('div', { class: 'decision-body md-body' });
    appendMarkdown(body, record.body);
    details.append(body);
    host.append(details);
  }
}
