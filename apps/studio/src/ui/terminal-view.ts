import { clear, el } from './dom.js';

export interface TerminalUiState {
  status: { available: boolean; mode: string; adapter: string; reason: string } | null;
  session: { id: string; token: string; mode: string; adapter: string; reason: string } | null;
  output: string;
  error: string | null;
}

export function emptyTerminalState(): TerminalUiState {
  return { status: null, session: null, output: '', error: null };
}

export function mountTerminal(
  page: HTMLElement,
  state: TerminalUiState,
  actions: { start: () => void; stop: () => void; send: (data: string) => void },
): void {
  clear(page);
  const head = el('div', { class: 'page-head' });
  const titles = el('div');
  titles.append(el('h1', {}, 'Terminal'), el('p', { class: 'lede' }, 'Optional local shell for this workspace. Command logs stay in the bar below.'));
  head.append(titles);
  page.append(head);

  const status = state.status;
  const banner = el('p', { class: `terminal-banner ${status?.mode === 'pty' ? 'ok' : 'fallback'}` });
  banner.textContent = status ? `${status.mode === 'pty' ? 'Interactive PTY' : 'Pipe fallback'} · ${status.reason}` : 'Checking terminal availability…';
  page.append(banner);

  const row = el('div', { class: 'page-actions' });
  const start = el('button', { type: 'button', class: 'token-tab active' }, state.session ? 'Restart session' : 'Start session');
  const stop = el('button', { type: 'button', class: 'token-tab' }, 'Close session');
  start.addEventListener('click', actions.start);
  stop.addEventListener('click', actions.stop);
  row.append(start, stop);
  page.append(row);
  if (state.error) page.append(el('p', { class: 'add-error' }, state.error));

  const host = el('div', { class: 'terminal-host', id: 'terminal-host' });
  const screen = el('pre', { class: 'terminal-fallback', id: 'terminal-fallback' }, state.output || 'Start a session to open the local shell.');
  host.append(screen);
  page.append(host);

  const form = el('form', { class: 'terminal-input-row' });
  const input = el('input', { class: 'token-search terminal-input', type: 'text', placeholder: 'Type a command and press Enter', autocomplete: 'off' });
  form.append(input);
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!input.value) return;
    actions.send(`${input.value}\n`);
    input.value = '';
  });
  page.append(form);
}

export async function attachXterm(host: HTMLElement, onData: (data: string) => void): Promise<{ write: (data: string) => void; dispose: () => void } | null> {
  try {
    const mod = await import('../../vendor/xterm.mjs');
    const term = new mod.Terminal({ convertEol: true, fontSize: 12, cursorBlink: true });
    clear(host);
    term.open(host);
    term.onData(onData);
    return {
      write: (data: string) => term.write(data),
      dispose: () => term.dispose(),
    };
  } catch {
    return null;
  }
}
