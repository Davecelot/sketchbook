import '../../../../src/index.ts';
import './styles.css';
import type { DecisionRecord } from '../shared/decisions.js';
import type { TokenGraph } from '../shared/token-graph.js';
import { emptyDecisionsState, mountDecisions, renderDecisionInspector, type DecisionsState } from './decisions-view.js';
import { escapeHtml } from './escape.js';
import { isComponentName } from '../shared/component-name.js';
import { emptyTokenMapState, focusToken, mountTokenMap, renderTokenInspector, type TokenMapState } from './token-map.js';
import { emptyEvidenceState, mountEvidence, type EvidenceState } from './evidence-view.js';
import { applyPreviewControls, fallbackPreviewSnippet, renderComponentPreview, serializePreviewSnippet, setPreviewRuntime } from './component-preview.js';
import { attachXterm, emptyTerminalState, mountTerminal, showTerminalFallbackInput, type TerminalUiState } from './terminal-view.js';

interface Boot {
  csrf: string;
  port: number;
  host: string;
  workspace: string;
}

interface ComponentRow {
  name: string;
  tag: string;
  status: string;
  version: string;
  path: string;
  props: number;
  driftNotes: number;
  parity: string;
  evidence: { green: string | null; failed: number; total: number; passing: number };
  issues: Array<{ kind: string; message: string }>;
}

interface Finding {
  severity: 'error' | 'warning' | 'info';
  check: string;
  file: string | null;
  message: string;
  token?: string;
  fix: string | null;
}

interface ComponentDetail {
  entry: { name: string; path: string; tag: string; status: string };
  contract: Record<string, unknown> | null;
  evidence: Record<string, unknown> | null;
}

interface HistoryItem {
  id: string;
  command: string;
  args?: string[];
  status: string;
  exitCode: number | null;
  durationMs: number | null;
  output?: string;
}

interface Workspace {
  name: string;
  prefix: string;
  project: boolean;
  components: ComponentRow[];
  attention: ComponentRow[];
  ready: ComponentRow[];
  findings: Finding[];
  lastCheckAt: string | null;
  health: { attention: number; ready: number; total: number; contracts: number; checks: number; tokens: number };
  queue: { state: string; queued: number; items: Array<{ id: string; command: { command: string }; status: string }>; paused: boolean };
  history: HistoryItem[];
  tokens: string[];
  decisions: DecisionRecord[];
  port: number;
  preview?: { prefix: string; bundle: string | null; tokens: string | null; fonts: string | null; built: boolean };
}

const ICONS: Record<string, string> = {
  overview: '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><rect x="2.5" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="9" y="2.5" width="4.5" height="4.5" rx="1"/><rect x="2.5" y="9" width="4.5" height="4.5" rx="1"/><rect x="9" y="9" width="4.5" height="4.5" rx="1"/></svg>',
  components: '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 4.5h10M3 8h10M3 11.5h10"/></svg>',
  evidence: '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 8.5 6.5 11 12 5"/></svg>',
  tokens: '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="8" cy="8" r="5.25"/></svg>',
  logs: '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 4h10v8H3z"/><path d="M5 7h6M5 9.5h4"/></svg>',
  decisions: '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M4 3.5h8v9H4z"/><path d="M6 6.5h4M6 9h3"/></svg>',
  terminal: '<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M3 4.5 6.5 8 3 11.5"/><path d="M8 12h5"/></svg>',
};

function needsLabel(count: number): string {
  return count === 1 ? '1 needs attention' : `${count} need attention`;
}

function isTypingTarget(event: KeyboardEvent): boolean {
  const path = event.composedPath();
  return path.some((node) => {
    if (!(node instanceof HTMLElement)) return false;
    const tag = node.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || node.isContentEditable;
  });
}

const bootEl = document.getElementById('studio-boot');
const boot = JSON.parse(bootEl?.textContent || '{}') as Boot;
const csrf = document.querySelector('meta[name="studio-csrf"]')?.getAttribute('content') || boot.csrf;

const state = {
  view: 'overview',
  workspace: null as Workspace | null,
  filter: 'all',
  query: '',
  selected: null as string | null,
  detail: null as ComponentDetail | null,
  dockOpen: false,
  popover: false,
  logs: [] as string[],
  lastCommand: 'No commands yet',
  lastExit: null as number | null,
  lastDuration: null as number | null,
  showReady: false,
  expandedLog: null as string | null,
  expandedRow: null as string | null,
  addPrompt: false,
  addName: '',
  addError: '',
  gPending: false,
  tokens: emptyTokenMapState() as TokenMapState,
  decisions: emptyDecisionsState() as DecisionsState,
  evidence: emptyEvidenceState() as EvidenceState,
  terminal: emptyTerminalState() as TerminalUiState,
  previewControls: {} as Record<string, Record<string, string>>,
  previewSlot: {} as Record<string, string>,
  previewStage: '' as '' | 'light' | 'dark' | 'sunken',
  previewBundleKey: '',
};

const app = document.getElementById('app');
if (!app) throw new Error('Missing app root');
const root = app;

function themePref(): string {
  return localStorage.getItem('studio-theme') || '';
}

function applyTheme(theme: string): void {
  if (theme === 'light' || theme === 'dark') document.documentElement.setAttribute('data-theme', theme);
  else document.documentElement.removeAttribute('data-theme');
}

applyTheme(themePref() || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));

const themeObserver = new MutationObserver(() => {
  render();
});
themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

async function api(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.method && init.method !== 'GET') {
    headers.set('X-Studio-CSRF', csrf);
    headers.set('Content-Type', 'application/json');
  }
  return fetch(path, { ...init, headers });
}

async function loadDecisionRecords(): Promise<void> {
  const res = await api('/api/decisions');
  if (!res.ok) return;
  const payload = (await res.json()) as { decisions?: DecisionRecord[] };
  state.decisions.records = payload.decisions ?? [];
}

async function ensureConsumerPreview(workspace: Workspace): Promise<void> {
  const prefix = workspace.prefix || 'sb';
  const built = workspace.preview?.built !== false && Boolean(workspace.preview?.bundle || prefix === 'sb');
  setPreviewRuntime(prefix, prefix === 'sb' ? true : Boolean(workspace.preview?.built));
  const bundle = workspace.preview?.bundle;
  const key = `${prefix}:${bundle ?? ''}:${built}`;
  if (state.previewBundleKey === key) return;
  state.previewBundleKey = key;
  if (prefix === 'sb' || !bundle) return;
  try {
    await import(/* @vite-ignore */ bundle);
    setPreviewRuntime(prefix, true);
  } catch {
    setPreviewRuntime(prefix, false);
  }
}

async function refresh(): Promise<void> {
  const res = await api('/api/workspace');
  state.workspace = (await res.json()) as Workspace;
  if (state.workspace) await ensureConsumerPreview(state.workspace);
  if (state.view === 'decisions') await loadDecisionRecords();
  else state.decisions.records = state.workspace?.decisions ?? [];
  render();
}

async function loadTokenGraph(): Promise<void> {
  try {
    const res = await api('/api/tokens/graph');
    if (!res.ok) throw new Error('graph');
    state.tokens.graph = (await res.json()) as TokenGraph;
    state.tokens.error = null;
  } catch {
    state.tokens.graph = null;
    state.tokens.error = 'failed';
    state.tokens.tab = 'files';
  }
}

function timeLabel(iso: string | null): string {
  if (!iso) return 'never';
  const date = new Date(iso);
  return date.toLocaleTimeString('en-GB', { hour12: false });
}

function viewTitle(): string {
  return ({ overview: 'Overview', components: 'Components', evidence: 'Evidence', tokens: 'Tokens', logs: 'Logs', decisions: 'Decisions', terminal: 'Terminal' } as Record<string, string>)[state.view] ?? 'Overview';
}

function navButton(id: string, label: string): string {
  return `<sb-sidebar-menu-item><sb-sidebar-menu-button href="#" data-view="${id}" ${state.view === id ? 'active' : ''}><span class="nav-icon">${ICONS[id] ?? ''}</span>${label}</sb-sidebar-menu-button></sb-sidebar-menu-item>`;
}

function shell(): string {
  const ws = state.workspace;
  const port = ws?.port ?? boot.port;
  return `
    <sb-sidebar-provider>
      <sb-sidebar label="Studio navigation" collapsible="offcanvas">
        <sb-sidebar-header>
          <div class="brand"><img src="/sketchbook-icon.svg" alt=""><strong>Sketchbook Studio</strong></div>
        </sb-sidebar-header>
        <sb-sidebar-content>
          <sb-sidebar-group>
            <sb-sidebar-group-label>WORKSPACE</sb-sidebar-group-label>
            <sb-sidebar-menu>${navButton('overview', 'Overview')}${navButton('components', 'Components')}</sb-sidebar-menu>
          </sb-sidebar-group>
          <sb-sidebar-group>
            <sb-sidebar-group-label>VERIFY</sb-sidebar-group-label>
            <sb-sidebar-menu>${navButton('evidence', 'Evidence')}${navButton('tokens', 'Tokens')}</sb-sidebar-menu>
          </sb-sidebar-group>
          <sb-sidebar-group>
            <sb-sidebar-group-label>SYSTEM</sb-sidebar-group-label>
            <sb-sidebar-menu>${navButton('logs', 'Logs')}${navButton('terminal', 'Terminal')}${navButton('decisions', 'Decisions')}</sb-sidebar-menu>
          </sb-sidebar-group>
        </sb-sidebar-content>
        <sb-sidebar-footer>
          <sb-button variant="tertiary" id="footer-live" style="width:100%">
            <span class="footer-live"><span class="live-dot"></span><span class="num">${escapeHtml(boot.host)}:${escapeHtml(port)}</span></span>
          </sb-button>
        </sb-sidebar-footer>
      </sb-sidebar>
      <div class="shell">
        <header class="topbar">
          <div class="topbar-left">
            <sb-sidebar-trigger></sb-sidebar-trigger>
            <img class="mobile-icon" src="/sketchbook-icon.svg" alt="">
            <div class="crumb"><span class="crumb-prefix">Studio / </span><strong>${escapeHtml(viewTitle())}</strong></div>
          </div>
          <div class="topbar-right">
            <sb-button variant="tertiary" id="search-btn" aria-label="Search">
              <svg class="search-glyph" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="7" cy="7" r="4.25"/><path d="m10.2 10.2 3 3"/></svg>
              <span class="search-label">Search…</span>
              <sb-kbd>⌘K</sb-kbd>
            </sb-button>
            <sb-toggle-group id="theme-toggle" class="theme-switch" aria-label="Color theme" value="${document.documentElement.getAttribute('data-theme') ?? 'light'}">
              <sb-toggle-group-item value="light" aria-label="Light">☀</sb-toggle-group-item>
              <sb-toggle-group-item value="dark" aria-label="Dark"><svg class="theme-moon" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.2 9.4A5.4 5.4 0 0 1 6.6 2.8 5.5 5.5 0 1 0 13.2 9.4z"/></svg></sb-toggle-group-item>
            </sb-toggle-group>
          </div>
        </header>
        <main class="main">
          ${overviewView()}
          ${componentsView()}
          ${evidenceView()}
          ${tokensView()}
          ${logsView()}
          ${terminalView()}
          ${decisionsView()}
        </main>
        ${dock()}
        ${inspector()}
      </div>
    </sb-sidebar-provider>
    ${palette()}
    ${dryrun()}
  `;
}

function overviewView(): string {
  const ws = state.workspace;
  const health = ws?.health;
  const attention = ws?.attention ?? [];
  const project = ws?.project !== false;
  return `
    <section class="view page overview ${state.view === 'overview' ? 'active' : ''}" data-page="overview">
      <div class="page-head">
        <div>
          <h1>Overview</h1>
          <p class="lede">${project ? 'Live status for this workspace.' : 'This folder is not a Sketchbook project.'}</p>
        </div>
        <div class="page-actions">
          <sb-button variant="tertiary" data-run="doctor">sketchbook doctor</sb-button>
          <sb-button data-run="check">Run sketchbook check</sb-button>
        </div>
      </div>
      ${
        project
          ? `<div class="health" id="health-line">
        <span class="dot ${health?.attention ? 'warn' : ''}"></span>
        <span class="num">${escapeHtml(needsLabel(health?.attention ?? 0))} · ${escapeHtml(health?.ready ?? 0)} / ${escapeHtml(health?.total ?? 0)} ready<span class="last-check"> · last check ${escapeHtml(timeLabel(ws?.lastCheckAt ?? null))}</span> ⌄</span>
        <div class="popover ${state.popover ? 'open' : ''}" id="health-pop">
          <div><span>Contracts</span><span>${escapeHtml(health?.contracts ?? 0)}</span></div>
          <div><span>Checks</span><span>${escapeHtml(health?.checks ?? 0)}</span></div>
          <div><span>Tokens</span><span>${escapeHtml(health?.tokens ?? 0)}</span></div>
          <div><span>Last check</span><span>${escapeHtml(timeLabel(ws?.lastCheckAt ?? null))}</span></div>
        </div>
      </div>
      <h2 style="font-size:14px;margin:0 0 8px">Needs attention</h2>
      ${attention.length === 0 ? `<sb-empty><sb-empty-header><sb-empty-title>All clear</sb-empty-title><sb-empty-description>No components need attention.</sb-empty-description></sb-empty-header></sb-empty>` : `<div class="attention">${attention.slice(0, 8).map(attentionRow).join('')}</div><a class="view-all" href="#" data-view="components">View all ${escapeHtml(ws?.components.length ?? attention.length)} →</a>`}`
          : `<sb-empty><sb-empty-header><sb-empty-title>Not a Sketchbook project</sb-empty-title><sb-empty-description>Run sketchbook init to create harness.config.json in this folder.</sb-empty-description></sb-empty-header></sb-empty>`
      }
    </section>
  `;
}

function attentionRow(row: ComponentRow): string {
  const kind = row.issues[0]?.kind ?? 'Review';
  return `
    <div class="attention-row ${state.expandedRow === row.name ? 'open' : ''}">
      <button class="attention-summary" data-expand="${escapeHtml(row.name)}" type="button">
        <span class="status-dot ${kind === 'Evidence' ? 'bad' : 'warn'}"></span>
        <span>${escapeHtml(kind)}</span>
        <span class="tag">${escapeHtml(row.tag)}</span>
        <span class="issue">${escapeHtml(row.issues[0]?.message ?? '')}</span>
        <span class="meta">${escapeHtml(row.version)} · ${escapeHtml(row.path)}</span>
        <span class="chevron" aria-hidden="true">›</span>
      </button>
      <div class="facts">
        <p>${row.issues.map((issue) => escapeHtml(issue.message)).join('<br>')}</p>
        <sb-button variant="tertiary" data-open="${escapeHtml(row.name)}">Open component</sb-button>
        <sb-button variant="tertiary" data-preview="generate">Preview generate</sb-button>
      </div>
    </div>
  `;
}

function componentsView(): string {
  const ws = state.workspace;
  const query = state.query.toLowerCase();
  const rows = (ws?.components ?? []).filter((row) => {
    if (state.filter === 'attention' && !row.issues.length) return false;
    if (state.filter === 'ready' && row.issues.length) return false;
    if (query && !`${row.name} ${row.tag}`.toLowerCase().includes(query)) return false;
    return true;
  });
  const attention = rows.filter((row) => row.issues.length);
  const ready = rows.filter((row) => !row.issues.length);
  return `
    <section class="view page wide components-page ${state.view === 'components' ? 'active' : ''}">
      <div class="page-head"><div><h1>Components</h1><p class="lede">Contracts, parity, and evidence from this workspace.</p></div></div>
      <div class="filters">
        <sb-toggle-group id="component-filter" aria-label="Filter components" value="${escapeHtml(state.filter)}">
          <sb-toggle-group-item value="all">All</sb-toggle-group-item>
          <sb-toggle-group-item value="attention">Needs attention</sb-toggle-group-item>
          <sb-toggle-group-item value="ready">Ready</sb-toggle-group-item>
        </sb-toggle-group>
        <sb-input id="component-search" type="search" label="Search" hide-label placeholder="Search components" value="${escapeHtml(state.query)}"></sb-input>
      </div>
      ${groupTable('Needs attention', attention, true)}
      ${groupTable('Ready', ready, state.showReady || Boolean(state.query.trim()))}
    </section>
  `;
}

function groupTable(title: string, rows: ComponentRow[], open: boolean): string {
  if (!open) {
    if (!rows.length) return '';
    return `<div class="group"><div class="hidden-note">${rows.length} hidden · <a href="#" data-show-ready>Show</a></div></div>`;
  }
  return `
    <sb-collapsible class="group" expanded>
      <sb-collapsible-trigger>${escapeHtml(title)}</sb-collapsible-trigger>
      <sb-collapsible-content>
        <sb-table>
          <sb-table-header><sb-table-row><sb-table-head>Component</sb-table-head><sb-table-head>Drift notes</sb-table-head><sb-table-head>Status</sb-table-head><sb-table-head></sb-table-head></sb-table-row></sb-table-header>
          <sb-table-body>
            ${rows.map((row) => `<sb-table-row data-open="${escapeHtml(row.name)}"><sb-table-cell>${escapeHtml(row.name)}</sb-table-cell><sb-table-cell>${escapeHtml(row.parity)}</sb-table-cell><sb-table-cell>${escapeHtml(row.status)}</sb-table-cell><sb-table-cell>›</sb-table-cell></sb-table-row>`).join('')}
          </sb-table-body>
        </sb-table>
      </sb-collapsible-content>
    </sb-collapsible>
  `;
}

function evidenceView(): string {
  return `<section class="view page wide evidence-page ${state.view === 'evidence' ? 'active' : ''}" id="evidence-page"></section>`;
}

function terminalView(): string {
  return `<section class="view page wide terminal-page ${state.view === 'terminal' ? 'active' : ''}" id="terminal-page"></section>`;
}

function logsView(): string {
  const history = state.workspace?.history ?? [];
  return `
    <section class="view page wide ${state.view === 'logs' ? 'active' : ''}">
      <div class="page-head"><div><h1>Logs</h1><p class="lede">Recent Studio runs from this session.</p></div></div>
      ${history.length === 0 ? `<sb-empty><sb-empty-header><sb-empty-title>No runs yet</sb-empty-title><sb-empty-description>Run a command to fill this log.</sb-empty-description></sb-empty-header></sb-empty>` : history.map(logRow).join('')}
    </section>
  `;
}

function logRow(item: HistoryItem): string {
  const open = state.expandedLog === item.id;
  const label = `sketchbook ${item.command}${item.args?.length ? ` ${item.args.join(' ')}` : ''}`;
  return `
    <div class="finding">
      <button class="attention-summary" data-log="${escapeHtml(item.id)}" type="button" style="all:unset;cursor:pointer;display:grid;grid-template-columns:1fr auto auto;width:100%;gap:12px">
        <span>${escapeHtml(label)}</span>
        <span class="meta">${escapeHtml(item.status)}</span>
        <span class="num">${escapeHtml(item.exitCode ?? '—')}</span>
      </button>
      ${open ? `<div class="facts log-run" style="display:block">
        <pre class="log-output">${escapeHtml(item.output || 'No output stored for this run.')}</pre>
        <sb-button variant="tertiary" size="small" data-copy-output="${escapeHtml(item.id)}">Copy output</sb-button>
      </div>` : ''}
    </div>
  `;
}

function tokensView(): string {
  return `<section class="view page wide tokens-page ${state.view === 'tokens' ? 'active' : ''}" id="tokens-page"></section>`;
}

function decisionsView(): string {
  return `<section class="view page wide decisions-page ${state.view === 'decisions' ? 'active' : ''}" id="decisions-page"></section>`;
}

function dock(): string {
  const queue = state.workspace?.queue;
  const items = queue?.items ?? [];
  const queueOpen = Boolean(queue?.paused || items.length || queue?.state === 'running' || queue?.queued);
  const label = queue?.paused ? 'Paused on error' : queue?.state === 'running' ? 'Running' : queue?.queued ? `Queued (${queue.queued})` : 'Idle';
  const exit = state.lastExit;
  return `
    <footer class="dock ${state.dockOpen ? 'open' : ''}" id="dock">
      <div class="dock-bar" id="dock-toggle">
        <span>⌘</span>
        <strong class="dock-title">Command logs</strong>
        <span class="dock-sep">·</span>
        <span class="grow">${escapeHtml(state.lastCommand)}</span>
        ${queueOpen ? '' : '<span class="meta dock-idle">Idle</span>'}
        ${exit === null ? '' : `<span class="pill ${exit === 0 || exit === 2 ? 'ok' : 'bad'}">exit ${escapeHtml(exit)}</span>`}
        <span class="num meta">${state.lastDuration === null ? '' : `${escapeHtml(state.lastDuration)} ms`}</span>
        <sb-kbd class="dock-hint">⌘J</sb-kbd>
        <span>${state.dockOpen ? '⌄' : '⌃'}</span>
      </div>
      <div class="dock-body${queueOpen ? '' : ' queue-idle'}">
        <div class="log" id="log-pane">${state.logs.map((line) => escapeHtml(line)).join('\n') || 'Waiting for a command.'}</div>
        <aside class="queue">
          <strong>${escapeHtml(label)}</strong>
          <div class="queue-list">
            ${(queue?.items ?? []).map((item) => `<div class="queue-item"><span>${escapeHtml(item.command.command)}</span><span>${escapeHtml(item.status)}</span><sb-button size="tiny" variant="tertiary" data-cancel="${escapeHtml(item.id)}">Cancel</sb-button></div>`).join('')}
          </div>
          ${queue?.paused ? `<div class="queue-actions"><sb-button variant="tertiary" id="clear-queue">Clear queue</sb-button><sb-button id="resume-queue">Resume remaining</sb-button></div>` : ''}
        </aside>
      </div>
    </footer>
  `;
}

function palette(): string {
  const components = state.workspace?.components ?? [];
  return `
    <sb-dialog id="palette">
      <sb-dialog-content hide-close-button aria-label="Studio commands">
        <sb-command label="Studio commands">
          <sb-command-input placeholder="Search Studio"></sb-command-input>
          <sb-command-list>
            <sb-command-empty>No matching commands.</sb-command-empty>
            <sb-command-group label="Views">
              <sb-command-item value="view:overview">Overview<sb-command-shortcut>G O</sb-command-shortcut></sb-command-item>
              <sb-command-item value="view:components">Components<sb-command-shortcut>G C</sb-command-shortcut></sb-command-item>
              <sb-command-item value="view:evidence">Evidence<sb-command-shortcut>G E</sb-command-shortcut></sb-command-item>
              <sb-command-item value="view:logs">Logs<sb-command-shortcut>G L</sb-command-shortcut></sb-command-item>
              <sb-command-item value="view:tokens">Tokens</sb-command-item>
              <sb-command-item value="view:terminal">Terminal</sb-command-item>
              <sb-command-item value="view:decisions">Decisions</sb-command-item>
            </sb-command-group>
            <sb-command-group label="Commands">
              ${['check', 'doctor', 'generate', 'status', 'list', 'add'].map((cmd) => `<sb-command-item value="cmd:${cmd}">sketchbook ${cmd}</sb-command-item>`).join('')}
            </sb-command-group>
            <sb-command-group label="Components">
              ${components.map((row) => `<sb-command-item value="component:${escapeHtml(row.name)}">${escapeHtml(row.name)}</sb-command-item>`).join('')}
            </sb-command-group>
          </sb-command-list>
        </sb-command>
        ${
          state.addPrompt
            ? `<div class="add-prompt">
          <label class="meta" for="add-name">Component name</label>
          <input id="add-name" value="${escapeHtml(state.addName)}" placeholder="Date Picker" autocomplete="off">
          ${state.addError ? `<p class="add-error">${escapeHtml(state.addError)}</p>` : ''}
          <div class="page-actions">
            <sb-button variant="tertiary" id="add-cancel">Cancel</sb-button>
            <sb-button id="add-preview">Preview add</sb-button>
          </div>
        </div>`
            : ''
        }
        <div class="palette-footer">↑↓ navigate · ↵ select · esc close</div>
      </sb-dialog-content>
    </sb-dialog>
  `;
}

function dryrun(): string {
  return `
    <sb-dialog id="dryrun">
      <sb-dialog-content>
        <sb-dialog-header>
          <sb-dialog-title id="dry-title">Apply changes?</sb-dialog-title>
          <sb-dialog-description class="dry-note">Nothing has been written yet.</sb-dialog-description>
        </sb-dialog-header>
        <div class="diff" id="dry-diff"></div>
        <p class="meta" id="dry-summary"></p>
        <sb-dialog-footer>
          <sb-dialog-close><sb-button variant="tertiary">Cancel</sb-button></sb-dialog-close>
          <sb-button id="apply-changes">Apply changes</sb-button>
        </sb-dialog-footer>
      </sb-dialog-content>
    </sb-dialog>
  `;
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

function contractLists(detail: ComponentDetail | null): { props: string; variants: string; states: string; tokens: string } {
  const contract = asRecord(detail?.contract);
  const props = asRecord(contract?.props) ?? {};
  const states = asRecord(contract?.states) ?? {};
  const tokens = asRecord(contract?.tokens) ?? {};
  const propRows = Object.entries(props)
    .map(([name, spec]) => {
      const item = asRecord(spec);
      const values = Array.isArray(item?.values) ? item.values.map((entry) => String(entry)).join(', ') : String(item?.type ?? '');
      return `<div><span>${escapeHtml(name)}</span><span>${escapeHtml(values)}</span></div>`;
    })
    .join('');
  const variantRows = Object.entries(props)
    .filter(([, spec]) => asRecord(spec)?.type === 'variant')
    .map(([name, spec]) => {
      const values = Array.isArray(asRecord(spec)?.values) ? (asRecord(spec)?.values as unknown[]).map((entry) => String(entry)).join(', ') : '';
      return `<div><span>${escapeHtml(name)}</span><span>${escapeHtml(values)}</span></div>`;
    })
    .join('');
  const stateRows = Object.entries(states)
    .map(([name, spec]) => `<div><span>${escapeHtml(name)}</span><span>${escapeHtml(asRecord(spec)?.trigger ?? '')}</span></div>`)
    .join('');
  const tokenRows = Object.entries(tokens)
    .map(([name, value]) => {
      const text = String(value);
      const swatch = /^#[0-9a-f]{3,8}$/i.test(text) ? `<span class="token-swatch" style="background: ${escapeHtml(text)}"></span>` : '';
      return `<div><span>${escapeHtml(name)}</span><span>${swatch}${escapeHtml(text)}</span></div>`;
    })
    .join('');
  return {
    props: propRows || '<p class="meta">No props in this contract.</p>',
    variants: variantRows || '<p class="meta">No variant props.</p>',
    states: stateRows || '<p class="meta">No states listed.</p>',
    tokens: tokenRows || '<p class="meta">No component tokens.</p>',
  };
}

function evidenceLists(detail: ComponentDetail | null, row: ComponentRow): string {
  const evidence = asRecord(detail?.evidence);
  const green = asRecord(evidence?.green);
  const passing = Array.isArray(green?.passing) ? green.passing.map((item) => String(item)) : [];
  const failed = typeof green?.failed === 'number' ? green.failed : row.evidence.failed;
  const total = typeof green?.total === 'number' ? green.total : row.evidence.total;
  const checks = passing.map((item) => `<p>${escapeHtml(item)}</p>`).join('');
  return `<p>${escapeHtml(row.evidence.passing)} / ${escapeHtml(total)} passing${row.evidence.green ? ` · green ${escapeHtml(row.evidence.green)}` : ''}${failed ? ` · ${escapeHtml(failed)} failed` : ''}</p>
    <div class="inspect-checks">${checks || '<p class="meta">No recorded passing checks.</p>'}</div>`;
}

function matchingRuns(row: ComponentRow): HistoryItem[] {
  const needles = [row.name, row.tag, row.path.split('/').pop() ?? ''].map((item) => item.toLowerCase()).filter(Boolean);
  return (state.workspace?.history ?? []).filter((item) => {
    const hay = `${item.command} ${(item.args ?? []).join(' ')}`.toLowerCase();
    return needles.some((needle) => hay.includes(needle));
  });
}

function appTheme(): 'light' | 'dark' {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

function currentStage(): 'light' | 'dark' | 'sunken' {
  if (state.previewStage === 'light' || state.previewStage === 'dark' || state.previewStage === 'sunken') return state.previewStage;
  return appTheme();
}

function applyPreviewStage(host: HTMLElement): void {
  const stage = currentStage();
  const theme = stage === 'sunken' ? appTheme() : stage;
  host.setAttribute('data-theme', theme);
  host.setAttribute('data-stage', stage);
  document.querySelectorAll<HTMLButtonElement>('[data-stage]').forEach((button) => {
    button.setAttribute('aria-pressed', button.dataset.stage === stage ? 'true' : 'false');
  });
}

function refreshPreviewSnippet(): void {
  const host = document.getElementById('component-preview');
  const snippet = document.getElementById('preview-snippet');
  const row = state.workspace?.components.find((item) => item.name === state.selected);
  if (!host || !snippet || !row) return;
  snippet.textContent = serializePreviewSnippet(host, row.tag, {
    attrs: { ...previewDefaultAttrs(), ...(state.previewControls[row.name] ?? {}) },
    slot: state.previewSlot[row.name] ?? '',
    contract: asRecord(state.detail?.contract),
  }) || fallbackPreviewSnippet(row.tag, previewDefaultAttrs(), state.previewSlot[row.name] ?? '', undefined, asRecord(state.detail?.contract));
}

function applyLivePreview(): void {
  const host = document.getElementById('component-preview');
  const row = state.workspace?.components.find((item) => item.name === state.selected);
  if (!host || !row) return;
  applyPreviewControls(host, row.tag, { ...previewDefaultAttrs(), ...(state.previewControls[row.name] ?? {}) }, state.previewSlot[row.name]);
  applyPreviewStage(host);
  refreshPreviewSnippet();
}

function previewDefaultAttrs(): Record<string, string> {
  const props = asRecord(asRecord(state.detail?.contract)?.props) ?? {};
  const attrs: Record<string, string> = {};
  for (const [name, spec] of Object.entries(props)) {
    if (name === 'href') continue;
    const item = asRecord(spec);
    if (item?.default == null || item.default === '') continue;
    const type = String(item.type ?? '');
    if (type === 'boolean') attrs[name] = item.default === true ? 'true' : 'false';
    else if (type === 'variant' || type === 'text') attrs[name] = String(item.default);
  }
  return attrs;
}

function previewControlsHtml(row: ComponentRow): string {
  const props = asRecord(asRecord(state.detail?.contract)?.props) ?? {};
  const current = state.previewControls[row.name] ?? {};
  const rows: string[] = [];
  for (const [name, spec] of Object.entries(props)) {
    if (name === 'href') continue;
    const item = asRecord(spec);
    const type = String(item?.type ?? '');
    if (type === 'variant') {
      const values = Array.isArray(item?.values) ? item.values.map((entry) => String(entry)) : [];
      const selected = current[name] ?? String(item?.default ?? values[0] ?? '');
      if (values.length <= 4) {
        const pills = values
          .map((value) => `<button type="button" class="token-pill${value === selected ? ' active' : ''}" data-control="${escapeHtml(name)}" data-value="${escapeHtml(value)}">${escapeHtml(value)}</button>`)
          .join('');
        rows.push(`<div class="preview-control"><span>${escapeHtml(name)}</span><div class="token-pills">${pills}</div></div>`);
      } else {
        const options = values
          .map((value) => `<option value="${escapeHtml(value)}"${value === selected ? ' selected' : ''}>${escapeHtml(value)}</option>`)
          .join('');
        rows.push(`<div class="preview-control"><span>${escapeHtml(name)}</span><select data-control="${escapeHtml(name)}">${options}</select></div>`);
      }
      continue;
    }
    if (type === 'boolean') {
      const checked = (current[name] ?? String(item?.default ?? 'false')) === 'true';
      rows.push(`<div class="preview-control"><span>${escapeHtml(name)}</span><input type="checkbox" data-control="${escapeHtml(name)}"${checked ? ' checked' : ''}></div>`);
      continue;
    }
    if (type === 'text') {
      const value = current[name] ?? (item?.default == null ? '' : String(item.default));
      rows.push(`<div class="preview-control"><span>${escapeHtml(name)}</span><input type="text" data-control="${escapeHtml(name)}" value="${escapeHtml(value)}"></div>`);
      continue;
    }
    if (type === 'slot') {
      const value = state.previewSlot[row.name] ?? '';
      rows.push(`<div class="preview-control"><span>${escapeHtml(name)}</span><input type="text" data-slot="${escapeHtml(name)}" value="${escapeHtml(value)}"></div>`);
    }
  }
  if (!rows.length) return '';
  return `<div class="inspect-block"><h3>Controls</h3><div class="preview-controls">${rows.join('')}</div></div>`;
}

function inspector(): string {
  if (state.view === 'tokens' && state.tokens.selected) return `<aside class="drawer open token-drawer" id="drawer"></aside>`;
  if (state.view === 'decisions' && state.decisions.selected) return `<aside class="drawer open token-drawer" id="drawer"></aside>`;
  if (state.view !== 'components') return `<aside class="drawer" id="drawer"></aside>`;
  const row = state.workspace?.components.find((item) => item.name === state.selected);
  if (!row) return `<aside class="drawer" id="drawer"></aside>`;
  const lists = contractLists(state.detail);
  const runs = matchingRuns(row);
  return `
    <aside class="drawer open" id="drawer">
      <div class="drawer-head">
        <div><span class="status-dot ${row.issues.length ? 'warn' : ''}"></span> <strong>${escapeHtml(row.name)}</strong></div>
        <sb-button variant="tertiary" size="icon" id="close-drawer" aria-label="Close inspector">✕</sb-button>
      </div>
      <div class="fact-grid">
        <div class="fact"><span>Contract</span><strong class="num">${escapeHtml(row.version)}</strong></div>
        <div class="fact"><span>Props</span><strong class="num">${escapeHtml(row.props)}</strong></div>
        <div class="fact"><span>Drift notes</span><strong>${escapeHtml(row.parity)}</strong></div>
      </div>
      <sb-tabs value="contract">
        <sb-tabs-list variant="line" aria-label="Component inspector">
          <sb-tabs-trigger value="contract">Contract</sb-tabs-trigger>
          <sb-tabs-trigger value="evidence">Evidence</sb-tabs-trigger>
          <sb-tabs-trigger value="logs">Logs</sb-tabs-trigger>
        </sb-tabs-list>
        <sb-tabs-content value="contract">
          <div class="chips"><span class="chip">${escapeHtml(row.tag)}</span><span class="chip">${escapeHtml(row.status)}</span></div>
          <div class="inspect-block preview-stage">
            <div class="stage-bar">
              <h3>Preview</h3>
              <div class="stage-tools">
                <button type="button" class="token-tab" id="preview-reset">Reset</button>
                <button type="button" class="token-tab" id="preview-copy">Copy HTML</button>
                <div class="stage-surface" role="group" aria-label="Stage surface">
                  <button type="button" class="token-tab" data-stage="light">Light</button>
                  <button type="button" class="token-tab" data-stage="dark">Dark</button>
                  <button type="button" class="token-tab" data-stage="sunken">Sunken</button>
                </div>
              </div>
            </div>
            <div class="component-preview stage-canvas" id="component-preview"></div>
          </div>
          ${previewControlsHtml(row)}
          <div class="inspect-block"><h3>Props</h3><div class="inspect-kv">${lists.props}</div></div>
          <div class="inspect-block"><h3>Variants</h3><div class="inspect-kv">${lists.variants}</div></div>
          <div class="inspect-block"><h3>States</h3><div class="inspect-kv">${lists.states}</div></div>
          <div class="inspect-block"><h3>Tokens</h3><div class="inspect-kv inspect-kv-stack">${lists.tokens}</div></div>
          <div class="inspect-block"><h3>Snippet</h3><pre class="preview-snippet" id="preview-snippet"></pre></div>
        </sb-tabs-content>
        <sb-tabs-content value="evidence">${evidenceLists(state.detail, row)}</sb-tabs-content>
        <sb-tabs-content value="logs">${
          runs.length
            ? runs.map((item) => `<p class="meta">${escapeHtml(`sketchbook ${item.command}`)} · ${escapeHtml(item.status)} · exit ${escapeHtml(item.exitCode ?? '—')}</p>`).join('')
            : '<p class="meta">No matching runs for this component yet.</p>'
        }</sb-tabs-content>
      </sb-tabs>
      <div class="page-actions" style="margin-top:16px">
        <sb-button variant="tertiary" id="copy-snippet">Copy snippet</sb-button>
        <sb-button data-preview="generate">Preview generate</sb-button>
      </div>
    </aside>
  `;
}

let previewState: { operationId: string; fingerprint: string } | null = null;

function scrollLogTail(): void {
  const pane = document.getElementById('log-pane');
  if (!pane) return;
  pane.scrollTop = pane.scrollHeight;
  requestAnimationFrame(() => {
    pane.scrollTop = pane.scrollHeight;
  });
}

function render(): void {
  const scroll = document.querySelector('.main')?.scrollTop ?? 0;
  const active = document.activeElement as HTMLElement | null;
  const searchFocus = active?.classList.contains('token-search') ? active.getAttribute('placeholder') : null;
  const searchPos = active instanceof HTMLInputElement ? active.selectionStart : null;
  const componentSearch = document.getElementById('component-search') as (HTMLElement & { shadowRoot: ShadowRoot | null }) | null;
  const componentSearchInput = componentSearch?.shadowRoot?.querySelector('input') ?? null;
  const componentSearchFocused = Boolean(componentSearch && (active === componentSearch || active === componentSearchInput));
  const componentSearchPos = componentSearchInput?.selectionStart ?? null;
  const paletteOpen = Boolean((document.getElementById('palette') as (HTMLElement & { open?: boolean }) | null)?.open) || state.addPrompt;
  const paletteField = paletteInput();
  const paletteValue = paletteField?.value ?? '';
  const palettePos = paletteField?.selectionStart ?? null;
  const paletteFocused = Boolean(paletteField && (active === paletteField || active === document.querySelector('#palette sb-command-input')));
  const dryOpen = Boolean((document.getElementById('dryrun') as (HTMLElement & { open?: boolean }) | null)?.open);
  const addFocus = document.activeElement?.id === 'add-name';
  const liveProvider = root.querySelector(':scope > sb-sidebar-provider');
  const livePalette = document.getElementById('palette');
  const keptPalette = Boolean(livePalette && paletteOpen);
  if (liveProvider && livePalette) {
    const template = document.createElement('template');
    template.innerHTML = shell();
    const nextShell = template.content.querySelector('.shell');
    const currentShell = liveProvider.querySelector('.shell');
    if (nextShell && currentShell) currentShell.replaceWith(nextShell);
    for (const button of liveProvider.querySelectorAll<HTMLElement>('[data-view]')) {
      button.toggleAttribute('active', button.dataset.view === state.view);
    }
    const paletteShowsAdd = Boolean(livePalette.querySelector('.add-prompt'));
    const paletteShowsError = Boolean(livePalette.querySelector('.add-error'));
    if (!paletteOpen || paletteShowsAdd !== state.addPrompt || (state.addPrompt && paletteShowsError !== Boolean(state.addError))) {
      const nextPalette = template.content.querySelector('#palette');
      if (nextPalette) livePalette.replaceWith(nextPalette);
    }
    const liveDry = document.getElementById('dryrun');
    const nextDry = template.content.querySelector('#dryrun');
    if (liveDry && nextDry && !dryOpen) liveDry.replaceWith(nextDry);
  } else {
    root.innerHTML = shell();
  }
  const main = document.querySelector('.main');
  if (main) main.scrollTop = scroll;
  scrollLogTail();
  bind();
  mountPages();
  const palette = document.getElementById('palette') as (HTMLElement & { open: boolean }) | null;
  const dryrunDialog = document.getElementById('dryrun') as (HTMLElement & { open: boolean }) | null;
  if (palette && paletteOpen) {
    palette.open = true;
    if (!keptPalette) restorePaletteInput(paletteValue, palettePos, paletteFocused || paletteOpen);
  }
  if (dryrunDialog && dryOpen) dryrunDialog.open = true;
  if (componentSearchFocused) restoreComponentSearch(componentSearchPos);
  if (searchFocus) {
    const input = [...document.querySelectorAll<HTMLInputElement>('.token-search')].find((item) => item.getAttribute('placeholder') === searchFocus);
    if (input) {
      input.focus();
      if (searchPos !== null) input.setSelectionRange(searchPos, searchPos);
    }
  }
  if (addFocus || state.addPrompt) document.getElementById('add-name')?.focus();
}

const boundNodes = new WeakMap<EventTarget, Set<string>>();

function on<K extends string>(
  target: EventTarget | null | undefined,
  type: K,
  listener: (event: K extends keyof HTMLElementEventMap ? HTMLElementEventMap[K] : Event) => void,
): void {
  if (!target) return;
  const types = boundNodes.get(target) ?? new Set<string>();
  if (types.has(type)) return;
  types.add(type);
  boundNodes.set(target, types);
  target.addEventListener(type, listener as EventListener);
}
let terminalSocket: WebSocket | null = null;
let terminalTerm: { write: (data: string) => void; dispose: () => void } | null = null;

function mountPages(): void {
  const tokensPage = document.getElementById('tokens-page');
  if (tokensPage && state.view === 'tokens') {
    mountTokenMap(tokensPage, state.workspace?.tokens ?? [], state.tokens, render, () => undefined, (path) => void openStudioFile(path), {
      exportTokens: (format) => void exportTokenFile(format),
      previewSave: (path, text) => void previewTokenSave(path, text),
      confirmSave: () => void confirmTokenSave(),
      cancelPreview: () => {
        state.tokens.preview = null;
        render();
      },
    });
  }
  const evidencePage = document.getElementById('evidence-page');
  if (evidencePage && state.view === 'evidence') {
    mountEvidence(evidencePage, state.workspace?.findings ?? [], state.evidence, render, {
      onPreview: () => void preview('generate'),
      onAudit: () => void runCommand('audit-css', ['src']),
      onCheck: () => void runCommand('check', []),
    });
  }
  const terminalPage = document.getElementById('terminal-page');
  if (terminalPage && state.view === 'terminal') {
    mountTerminal(terminalPage, state.terminal, {
      start: () => void startTerminal(),
      stop: () => void stopTerminal(),
      send: (data) => sendTerminal(data),
    });
    const host = document.getElementById('terminal-host');
    if (host && state.terminal.session) {
      void attachXterm(host, (data) => sendTerminal(data)).then((term) => {
        terminalTerm?.dispose();
        terminalTerm = term;
        if (term && state.terminal.output) term.write(state.terminal.output);
        if (!term && terminalPage) showTerminalFallbackInput(terminalPage, (data) => sendTerminal(data));
      });
    }
  }
  const previewHost = document.getElementById('component-preview');
  const selected = state.workspace?.components.find((item) => item.name === state.selected);
  if (previewHost && selected && state.detail) {
    renderComponentPreview(previewHost, selected.tag, appTheme(), asRecord(state.detail.contract));
    applyLivePreview();
  }
  const decisionsPage = document.getElementById('decisions-page');
  if (decisionsPage && state.view === 'decisions') {
    mountDecisions(decisionsPage, state.decisions, render, () => undefined);
  }
  const drawer = document.getElementById('drawer');
  if (drawer && state.view === 'tokens' && state.tokens.selected) {
    renderTokenInspector(
      drawer,
      state.tokens,
      (id) => {
        focusToken(state.tokens, id);
        render();
      },
      () => {
        state.tokens.selected = null;
        state.tokens.pendingFit = true;
        render();
      },
      (path) => {
        void openStudioFile(path);
      },
    );
  }
  if (drawer && state.view === 'decisions' && state.decisions.selected) {
    renderDecisionInspector(
      drawer,
      state.decisions,
      () => {
        state.decisions.selected = null;
        render();
      },
      (name) => {
        state.decisions.selected = null;
        void openComponent(name);
      },
    );
  }
}

function bind(): void {
  document.querySelectorAll('[data-view]').forEach((el) => {
    on(el, 'click', (event) => {
      event.preventDefault();
      switchView((el as HTMLElement).dataset.view ?? 'overview');
    });
  });
  on(document.getElementById('health-line'), 'click', () => {
    state.popover = !state.popover;
    render();
  });
  on(document.getElementById('search-btn'), 'click', openPalette);
  const footerLive = document.getElementById('footer-live');
  on(footerLive, 'click', openPalette);
  on(document.getElementById('dock-toggle'), 'click', () => {
    state.dockOpen = !state.dockOpen;
    render();
  });
  on(document.getElementById('theme-toggle'), 'change', (event) => {
    const value = (event as CustomEvent<{ value: string[] }>).detail.value[0];
    if (value) {
      localStorage.setItem('studio-theme', value);
      applyTheme(value);
    }
  });
  on(document.getElementById('component-filter'), 'change', (event) => {
    state.filter = (event as CustomEvent<{ value: string[] }>).detail.value[0] ?? 'all';
    render();
  });
  on(document.getElementById('component-search'), 'input', (event) => {
    const field = event.currentTarget as HTMLElement & { value?: string };
    state.query = field.value ?? '';
    render();
  });
  document.querySelectorAll('[data-run]').forEach((el) => {
    on(el, 'click', () => {
      const command = (el as HTMLElement).dataset.run ?? 'check';
      const args = (el as HTMLElement).dataset.args ? (JSON.parse((el as HTMLElement).dataset.args ?? '[]') as string[]) : [];
      void runCommand(command, args);
    });
  });
  document.querySelectorAll('[data-preview]').forEach((el) => {
    on(el, 'click', () => void preview((el as HTMLElement).dataset.preview ?? 'generate'));
  });
  document.querySelectorAll('[data-expand]').forEach((el) => {
    on(el, 'click', () => {
      const name = (el as HTMLElement).dataset.expand ?? null;
      state.expandedRow = state.expandedRow === name ? null : name;
      render();
    });
  });
  document.querySelectorAll('[data-open]').forEach((el) => {
    on(el, 'click', () => {
      void openComponent((el as HTMLElement).dataset.open ?? null);
    });
  });
  document.querySelectorAll('[data-log]').forEach((el) => {
    on(el, 'click', () => {
      const id = (el as HTMLElement).dataset.log ?? null;
      state.expandedLog = state.expandedLog === id ? null : id;
      render();
    });
  });
  document.querySelectorAll('[data-copy-output]').forEach((el) => {
    on(el, 'click', (event) => {
      event.stopPropagation();
      const id = (el as HTMLElement).dataset.copyOutput;
      const item = state.workspace?.history.find((entry) => entry.id === id);
      void navigator.clipboard?.writeText(item?.output ?? '');
    });
  });
  const copyPreviewMarkup = () => {
    const row = state.workspace?.components.find((item) => item.name === state.selected);
    const host = document.getElementById('component-preview');
    const snippet = document.getElementById('preview-snippet')?.textContent ?? '';
    const markup = snippet || (row && host ? serializePreviewSnippet(host, row.tag, {
      attrs: { ...previewDefaultAttrs(), ...(state.previewControls[row.name] ?? {}) },
      slot: state.previewSlot[row.name] ?? '',
      contract: asRecord(state.detail?.contract),
    }) : '') || (row ? fallbackPreviewSnippet(row.tag, previewDefaultAttrs(), state.previewSlot[row.name] ?? '', undefined, asRecord(state.detail?.contract)) : '');
    void navigator.clipboard?.writeText(markup);
  };
  on(document.getElementById('copy-snippet'), 'click', copyPreviewMarkup);
  on(document.getElementById('preview-copy'), 'click', copyPreviewMarkup);
  on(document.getElementById('preview-reset'), 'click', () => {
    const row = state.workspace?.components.find((item) => item.name === state.selected);
    const host = document.getElementById('component-preview');
    if (!row || !host) return;
    delete state.previewControls[row.name];
    delete state.previewSlot[row.name];
    const props = asRecord(asRecord(state.detail?.contract)?.props) ?? {};
    document.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-control], [data-slot]').forEach((field) => {
      const key = field.dataset.control ?? field.dataset.slot ?? '';
      const spec = asRecord(props[key]);
      if (field instanceof HTMLInputElement && field.type === 'checkbox') field.checked = spec?.default === true;
      else if (field instanceof HTMLSelectElement) field.value = spec?.default == null ? field.options[0]?.value ?? '' : String(spec.default);
      else field.value = field.dataset.slot ? '' : spec?.default == null ? '' : String(spec.default);
    });
    document.querySelectorAll<HTMLButtonElement>('.preview-controls .token-pill').forEach((pill) => {
      const spec = asRecord(props[pill.dataset.control ?? '']);
      const fallback = Array.isArray(spec?.values) ? String(spec.values[0] ?? '') : '';
      const selected = spec?.default == null ? fallback : String(spec.default);
      pill.classList.toggle('active', pill.dataset.value === selected);
    });
    renderComponentPreview(host, row.tag, appTheme(), asRecord(state.detail?.contract));
    applyPreviewStage(host);
    refreshPreviewSnippet();
  });
  document.querySelectorAll<HTMLButtonElement>('[data-stage]').forEach((button) => {
    on(button, 'click', () => {
      const stage = button.dataset.stage;
      if (stage !== 'light' && stage !== 'dark' && stage !== 'sunken') return;
      state.previewStage = stage;
      const host = document.getElementById('component-preview');
      if (host) applyPreviewStage(host);
    });
  });
  document.querySelectorAll<HTMLElement>('.preview-controls [data-control]').forEach((field) => {
    const name = field.dataset.control ?? '';
    const row = state.workspace?.components.find((item) => item.name === state.selected);
    if (!name || !row) return;
    const commit = (value: string) => {
      const keepFocus = document.activeElement === field;
      state.previewControls[row.name] = { ...(state.previewControls[row.name] ?? {}), [name]: value };
      applyLivePreview();
      if (!keepFocus) return;
      const restore = () => {
        if (document.activeElement === field) return;
        const active = document.activeElement;
        if (active === document.body || active === document.documentElement) field.focus();
      };
      field.focus();
      const preview = document.getElementById('component-preview')?.querySelector(row.tag) as (HTMLElement & { updateComplete?: Promise<unknown> }) | null;
      void preview?.updateComplete?.then(restore);
      requestAnimationFrame(restore);
    };
    if (field instanceof HTMLButtonElement) {
      on(field, 'click', () => {
        field.parentElement?.querySelectorAll('.token-pill').forEach((pill) => pill.classList.toggle('active', pill === field));
        commit(field.dataset.value ?? '');
      });
      return;
    }
    on(field, 'input', () => {
      if (field instanceof HTMLInputElement && field.type === 'checkbox') commit(field.checked ? 'true' : 'false');
      else if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement) commit(field.value);
    });
    on(field, 'change', () => {
      if (field instanceof HTMLInputElement && field.type === 'checkbox') commit(field.checked ? 'true' : 'false');
      else if (field instanceof HTMLInputElement || field instanceof HTMLSelectElement) commit(field.value);
    });
  });
  document.querySelectorAll<HTMLInputElement>('.preview-controls [data-slot]').forEach((field) => {
    on(field, 'input', () => {
      const row = state.workspace?.components.find((item) => item.name === state.selected);
      if (!row) return;
      state.previewSlot[row.name] = field.value;
      applyLivePreview();
    });
  });
  on(document.getElementById('close-drawer'), 'click', () => {
    state.selected = null;
    state.detail = null;
    render();
  });
  on(document.getElementById('add-cancel'), 'click', () => {
    state.addPrompt = false;
    state.addError = '';
    render();
  });
  on(document.getElementById('add-preview'), 'click', () => submitAddPrompt());
  on(document.getElementById('add-name'), 'input', (event) => {
    state.addName = (event.target as HTMLInputElement).value;
    state.addError = '';
  });
  on(document.getElementById('add-name'), 'keydown', (event) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      submitAddPrompt();
    }
  });
  on(document.querySelector('[data-show-ready]'), 'click', (event) => {
    event.preventDefault();
    state.showReady = true;
    render();
  });
  on(document.getElementById('clear-queue'), 'click', () => void api('/api/queue/clear', { method: 'POST', body: '{}' }).then(refresh));
  on(document.getElementById('resume-queue'), 'click', () => void api('/api/queue/resume', { method: 'POST', body: '{}' }).then(refresh));
  document.querySelectorAll('[data-cancel]').forEach((el) => {
    on(el, 'click', () => void api(`/api/runs/${(el as HTMLElement).dataset.cancel}/cancel`, { method: 'POST', body: '{}' }).then(refresh));
  });
  on(document.getElementById('apply-changes'), 'click', () => void applyPreview());
  const paletteNode = document.getElementById('palette');
  on(paletteNode, 'sb-select', (event) => {
    const value = (event as CustomEvent<{ value: string }>).detail.value;
    const dialog = document.getElementById('palette') as HTMLElement & { open: boolean };
    if (value.startsWith('cmd:') && value.slice(4) === 'add') {
      state.addPrompt = true;
      state.addError = '';
      dialog.open = true;
      render();
      return;
    }
    dialog.open = false;
    state.addPrompt = false;
    if (value.startsWith('view:')) switchView(value.slice(5));
    if (value.startsWith('component:')) void openComponent(value.slice(10));
    if (value.startsWith('cmd:')) {
      const cmd = value.slice(4);
      if (cmd === 'generate') void preview('generate');
      else void runCommand(cmd, []);
    }
    render();
  });
}

function switchView(view: string): void {
  state.view = view;
  state.selected = null;
  state.detail = null;
  state.tokens.selected = null;
  state.decisions.selected = null;
  if (state.view === 'tokens' && !state.tokens.graph && !state.tokens.error) void loadTokenGraph().then(render);
  else if (state.view === 'decisions') void loadDecisionRecords().then(render);
  else if (state.view === 'terminal') void loadTerminalStatus().then(render);
  else render();
}

async function openComponent(name: string | null): Promise<void> {
  if (state.selected !== name) {
    state.previewStage = '';
    if (state.selected) {
      delete state.previewControls[state.selected];
      delete state.previewSlot[state.selected];
    }
  }
  state.view = 'components';
  state.selected = name;
  state.detail = null;
  state.tokens.selected = null;
  state.decisions.selected = null;
  render();
  if (!name) return;
  const res = await api(`/api/components/${encodeURIComponent(name)}`);
  if (!res.ok || state.selected !== name) return;
  state.detail = (await res.json()) as ComponentDetail;
  render();
}

async function openStudioFile(path: string): Promise<void> {
  state.view = 'tokens';
  state.tokens.tab = 'files';
  state.tokens.selected = null;
  const res = await api(`/api/tokens/file?path=${encodeURIComponent(path)}`);
  if (!res.ok) {
    state.tokens.file = { path, text: 'File is not available.' };
  } else {
    state.tokens.file = (await res.json()) as { path: string; text: string };
  }
  state.tokens.draft = state.tokens.file.text;
  state.tokens.preview = null;
  state.tokens.saveError = null;
  render();
}

async function exportTokenFile(format: 'json' | 'css'): Promise<void> {
  const res = await api(`/api/tokens/export?format=${format}`);
  if (!res.ok) return;
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = format === 'css' ? 'sketchbook-tokens.css' : 'sketchbook-tokens.json';
  link.click();
  URL.revokeObjectURL(url);
}

async function previewTokenSave(path: string, text: string): Promise<void> {
  const res = await api('/api/tokens/preview', { method: 'POST', body: JSON.stringify({ path, text }) });
  const body = (await res.json()) as { before?: string; after?: string; error?: string };
  if (!res.ok) {
    state.tokens.saveError = body.error ?? 'Token preview failed.';
    render();
    return;
  }
  state.tokens.preview = { before: body.before ?? '', after: body.after ?? text };
  state.tokens.saveError = null;
  render();
}

async function confirmTokenSave(): Promise<void> {
  const path = state.tokens.file?.path;
  const text = state.tokens.preview?.after ?? state.tokens.draft;
  if (!path || text == null) return;
  const res = await api('/api/tokens/save', { method: 'POST', body: JSON.stringify({ path, text, confirm: true }) });
  const body = (await res.json()) as { text?: string; error?: string };
  if (!res.ok) {
    state.tokens.saveError = body.error ?? 'Token save failed.';
    render();
    return;
  }
  state.tokens.file = { path, text: body.text ?? text };
  state.tokens.draft = state.tokens.file.text;
  state.tokens.preview = null;
  const zoom = state.tokens.zoom;
  const panX = state.tokens.panX;
  const panY = state.tokens.panY;
  await loadTokenGraph();
  state.tokens.zoom = zoom;
  state.tokens.panX = panX;
  state.tokens.panY = panY;
  state.tokens.pendingFit = false;
  await refresh();
}

async function loadTerminalStatus(): Promise<void> {
  const res = await api('/api/terminal');
  if (!res.ok) return;
  state.terminal.status = (await res.json()) as TerminalUiState['status'];
}

async function startTerminal(): Promise<void> {
  await stopTerminal();
  const res = await api('/api/terminal/sessions', { method: 'POST', body: JSON.stringify({ cwd: '.' }) });
  const body = (await res.json()) as { id?: string; token?: string; mode?: string; adapter?: string; reason?: string; error?: string };
  if (!res.ok || !body.id || !body.token) {
    state.terminal.error = body.error ?? 'Could not start a terminal session.';
    render();
    return;
  }
  state.terminal.session = { id: body.id, token: body.token, mode: body.mode ?? 'fallback', adapter: body.adapter ?? 'pipe', reason: body.reason ?? '' };
  state.terminal.status = { available: body.mode === 'pty', mode: body.mode ?? 'fallback', adapter: body.adapter ?? 'pipe', reason: body.reason ?? '' };
  state.terminal.output = '';
  state.terminal.error = null;
  render();
  const proto = location.protocol === 'https:' ? 'wss' : 'ws';
  terminalSocket = new WebSocket(`${proto}://${location.host}/api/terminal/socket?session=${encodeURIComponent(body.id)}&token=${encodeURIComponent(body.token)}`);
  terminalSocket.addEventListener('message', (event) => {
    try {
      const payload = JSON.parse(String(event.data)) as { type?: string; data?: string };
      if (payload.type === 'data' && payload.data) {
        state.terminal.output += payload.data;
        terminalTerm?.write(payload.data);
        const fallback = document.getElementById('terminal-fallback');
        if (fallback) fallback.textContent = state.terminal.output;
      }
    } catch {
      return;
    }
  });
}

async function stopTerminal(): Promise<void> {
  terminalSocket?.close();
  terminalSocket = null;
  terminalTerm?.dispose();
  terminalTerm = null;
  if (state.terminal.session) {
    await api('/api/terminal/close', { method: 'POST', body: JSON.stringify({ id: state.terminal.session.id }) });
  }
  state.terminal.session = null;
  state.terminal.output = '';
  render();
}

function sendTerminal(data: string): void {
  if (terminalSocket?.readyState === WebSocket.OPEN) terminalSocket.send(JSON.stringify({ type: 'data', data }));
}

function submitAddPrompt(): void {
  const name = state.addName.trim();
  if (!isComponentName(name)) {
    state.addError = 'Use a name that starts with a letter and contains only letters, numbers, spaces, hyphens, or underscores.';
    render();
    return;
  }
  state.addPrompt = false;
  state.addError = '';
  const dialog = document.getElementById('palette') as HTMLElement & { open: boolean };
  if (dialog) dialog.open = false;
  void preview('add', [name]);
}

function paletteInput(): HTMLInputElement | null {
  const host = document.querySelector('#palette sb-command-input');
  return host?.shadowRoot?.querySelector('input') ?? null;
}

function focusPaletteInput(): void {
  restorePaletteInput(paletteInput()?.value ?? '', paletteInput()?.selectionStart ?? null, true);
}

let paletteSeed = '';

function restorePaletteInput(value: string, pos: number | null, focus: boolean): void {
  paletteSeed = value;
  const attempt = (writeSeed: boolean) => {
    const host = document.querySelector('#palette sb-command-input') as (HTMLElement & { value?: string; updateComplete?: Promise<unknown> }) | null;
    const input = paletteInput();
    if (input) {
      if (!input.value && paletteSeed) input.value = paletteSeed.slice(0, 64);
      if (focus) input.focus();
      if (writeSeed && pos !== null && input.value === paletteSeed) input.setSelectionRange(pos, pos);
      return;
    }
    if (focus) host?.focus();
  };
  attempt(true);
  requestAnimationFrame(() => attempt(false));
  const host = document.querySelector('#palette sb-command-input') as (HTMLElement & { updateComplete?: Promise<unknown> }) | null;
  void host?.updateComplete?.then(() => attempt(false));
}

function restoreComponentSearch(pos: number | null): void {
  const host = document.getElementById('component-search') as (HTMLElement & { updateComplete?: Promise<unknown>; shadowRoot: ShadowRoot | null }) | null;
  const focus = () => {
    const input = host?.shadowRoot?.querySelector('input');
    input?.focus();
    if (input && pos !== null) input.setSelectionRange(pos, pos);
  };
  focus();
  void host?.updateComplete?.then(() => {
    focus();
    requestAnimationFrame(focus);
  });
}

function openPalette(): void {
  const dialog = document.getElementById('palette') as HTMLElement & { open: boolean };
  if (dialog) dialog.open = true;
  const input = paletteInput();
  if (input) input.focus();
  else document.querySelector<HTMLElement>('#palette sb-command-input')?.focus();
  focusPaletteInput();
}

async function runCommand(command: string, args: string[]): Promise<void> {
  state.lastCommand = `sketchbook ${command}${args.length ? ` ${args.join(' ')}` : ''}`;
  await api('/api/commands', { method: 'POST', body: JSON.stringify({ command, args }) });
  await refresh();
}

async function preview(command: string, args: string[] = []): Promise<void> {
  const res = await api('/api/preview', { method: 'POST', body: JSON.stringify({ command, args, options: command === 'add' ? { blank: true } : {} }) });
  const data = (await res.json()) as { operationId: string; fingerprint: string; summary: string; additions: number; deletions: number; files: string[]; diff: Array<{ kind: string; text: string; file: string }>; error?: string };
  if (!res.ok) {
    state.logs.push(data.error ?? 'Preview failed');
    render();
    return;
  }
  previewState = { operationId: data.operationId, fingerprint: data.fingerprint };
  render();
  const dialog = document.getElementById('dryrun') as HTMLElement & { open: boolean };
  const title = document.getElementById('dry-title');
  const summary = document.getElementById('dry-summary');
  const diff = document.getElementById('dry-diff');
  if (title) title.textContent = data.summary || `Apply ${data.additions + data.deletions} changes to ${data.files.length} files?`;
  if (summary) summary.textContent = `+${data.additions} −${data.deletions} across ${data.files.length} files`;
  if (diff) {
    diff.innerHTML = data.diff.map((line) => `<div class="${line.kind === 'add' ? 'add' : line.kind === 'del' ? 'del' : 'file'}">${escapeHtml(line.kind === 'add' ? `+${line.text}` : line.kind === 'del' ? `−${line.text}` : line.text)}</div>`).join('');
  }
  if (dialog) dialog.open = true;
}

async function applyPreview(): Promise<void> {
  if (!previewState) return;
  await api('/api/apply', { method: 'POST', body: JSON.stringify({ ...previewState, confirm: true }) });
  const dialog = document.getElementById('dryrun') as HTMLElement & { open: boolean };
  if (dialog) dialog.open = false;
  await refresh();
}

function connectEvents(): void {
  const source = new EventSource('/api/events');
  source.addEventListener('studio', (event) => {
    const data = JSON.parse((event as MessageEvent).data) as { kind: string; payload?: { line?: string; exitCode?: number; durationMs?: number; command?: string }; runId: string | null };
    if (data.kind === 'stdout' || data.kind === 'stderr') state.logs.push(data.payload?.line ?? '');
    if (data.kind === 'started') state.lastCommand = `sketchbook ${data.payload?.command ?? ''}`.trim();
    if (data.kind === 'done') {
      state.lastExit = data.payload?.exitCode ?? state.lastExit;
      state.lastDuration = data.payload?.durationMs ?? null;
      if ((data.payload?.exitCode ?? 0) !== 0 && data.payload?.exitCode !== 2) {
        state.dockOpen = true;
        render();
        scrollLogTail();
      }
      void refresh().then(() => scrollLogTail());
    }
    if (data.kind === 'error') {
      state.dockOpen = true;
      render();
      scrollLogTail();
    }
    const pane = document.getElementById('log-pane');
    if (pane && (data.kind === 'stdout' || data.kind === 'stderr')) {
      pane.textContent = state.logs.join('\n');
      pane.scrollTop = pane.scrollHeight;
    }
  });
}

document.addEventListener('keydown', (event) => {
  const meta = event.metaKey || event.ctrlKey;
  if (meta && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    openPalette();
    return;
  }
  const palette = document.getElementById('palette') as (HTMLElement & { open?: boolean }) | null;
  if (palette?.open && event.key.length === 1 && !meta && !event.altKey && !event.isComposing) {
    const target = event.composedPath()[0];
    const editing = target instanceof HTMLElement && (
      target.isContentEditable
      || target instanceof HTMLInputElement
      || target instanceof HTMLTextAreaElement
      || target instanceof HTMLSelectElement
    );
    if (editing) return;
    const input = paletteInput();
    if (!input) {
      event.preventDefault();
      if (paletteSeed.length < 64) paletteSeed += event.key;
      return;
    }
    event.preventDefault();
    const start = input.selectionStart ?? input.value.length;
    const end = input.selectionEnd ?? input.value.length;
    input.value = `${input.value.slice(0, start)}${event.key}${input.value.slice(end)}`;
    input.setSelectionRange(start + 1, start + 1);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
  }
  if (meta && event.key.toLowerCase() === 'j') {
    event.preventDefault();
    state.dockOpen = !state.dockOpen;
    render();
  }
  if (event.key === 'Escape') {
    if (state.addPrompt) {
      state.addPrompt = false;
      state.addError = '';
      render();
      return;
    }
    if (state.tokens.preview && state.view === 'tokens') {
      state.tokens.preview = null;
      render();
      return;
    }
    if (state.tokens.file && state.view === 'tokens') {
      state.tokens.file = null;
      state.tokens.draft = null;
      render();
      return;
    }
    if (state.view === 'tokens' && state.tokens.selected) {
      state.tokens.selected = null;
      state.tokens.pendingFit = true;
      render();
      return;
    }
    if (state.view === 'tokens' && state.tokens.query) {
      state.tokens.query = '';
      render();
      return;
    }
    if (state.view === 'decisions' && state.decisions.selected) {
      state.decisions.selected = null;
      render();
      return;
    }
    state.selected = null;
    state.popover = false;
    render();
  }
  if (isTypingTarget(event)) {
    state.gPending = false;
    return;
  }
  if (!meta && event.key.toLowerCase() === 'g') state.gPending = true;
  else if (state.gPending) {
    const map: Record<string, string> = { o: 'overview', c: 'components', e: 'evidence', l: 'logs' };
    const next = map[event.key.toLowerCase()];
    if (next) switchView(next);
    state.gPending = false;
  }
});

render();
connectEvents();
void loadTokenGraph().then(() => refresh()).then(() => runCommand('check', []));
