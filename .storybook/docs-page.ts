import React from 'react';
import { Controls, Description, Primary, Source, Title, useOf } from '@storybook/addon-docs/blocks';

type Sheet = {
  tag: string;
  component: string;
  tokens: Record<string, string>;
  states: string[];
  keyboard: Record<string, string>;
  aria: string[];
  dimensions: Record<string, string[]>;
  excluded: Record<string, string>[];
  usage: { do: string; dont: string }[];
};

type SketchbookDocs = {
  sketchbookAnatomy?: string;
  sketchbookContract?: string;
  sketchbookStatus?: string;
  sketchbookSheet?: Sheet;
};

const STATE_COLUMNS = [
  { id: 'default', label: 'Default' },
  { id: 'hover', label: 'Hover', state: 'hover' },
  { id: 'focus', label: 'Focus', state: 'focus-visible' },
  { id: 'disabled', label: 'Disabled', state: 'disabled' },
  { id: 'loading', label: 'Loading', state: 'loading' },
];

const cssVar = (path: string) => `--sb-${path.replace(/\./g, '-')}`;

const excluded = (combo: Record<string, string>, rules: Record<string, string>[]) =>
  rules.some((rule) => Object.entries(rule).every(([key, value]) => key === 'reason' || combo[key] === value));

function TokenValue({ name }: { name: string }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  const [value, setValue] = React.useState('');
  React.useEffect(() => {
    setValue(getComputedStyle(document.documentElement).getPropertyValue(cssVar(name)).trim());
  }, [name]);
  const color = value.startsWith('#') || value.startsWith('rgb') || value.startsWith('oklch');
  return React.createElement(
    'span',
    { className: 'sb-token-value' },
    color ? React.createElement('span', { className: 'sb-token-swatch', style: { background: value }, 'aria-hidden': true }) : null,
    React.createElement('code', { ref }, value || cssVar(name)),
  );
}

function Matrix({ sheet }: { sheet: Sheet }) {
  const dims = Object.entries(sheet.dimensions);
  const rowDim = dims[0]?.[0];
  const rows = rowDim ? sheet.dimensions[rowDim] ?? [''] : [''];
  const sizeDim = dims.find(([name]) => name === 'size')?.[0];
  const size = sizeDim ? sheet.dimensions[sizeDim]?.includes('medium') ? 'medium' : sheet.dimensions[sizeDim]?.[0] : undefined;
  const columns = STATE_COLUMNS.filter((column) => column.id === 'default' || sheet.states.includes(column.state ?? ''));
  if (!sheet.tag) return null;
  return React.createElement(
    'section',
    { className: 'sb-docs-block', id: 'variant-state' },
    React.createElement('h2', null, 'Variant and state'),
    React.createElement(
      'div',
      { className: 'sb-matrix', style: { gridTemplateColumns: `minmax(8rem, 12rem) repeat(${columns.length}, minmax(6rem, 1fr))` } },
      React.createElement(
        'div',
        { className: 'sb-matrix-row sb-matrix-head' },
        React.createElement('div', { className: 'sb-matrix-corner' }, rowDim ? `${rowDim} / state` : 'State'),
        columns.map((column) => React.createElement('div', { key: column.id, className: 'sb-matrix-colhead' }, column.label)),
      ),
      rows.map((row) =>
        React.createElement(
          'div',
          { key: row || 'row', className: 'sb-matrix-row' },
          React.createElement('div', { className: 'sb-matrix-rowhead' }, row || sheet.component),
          columns.map((column) => {
            const combo = { ...(rowDim && row ? { [rowDim]: row } : {}), ...(size ? { size } : {}) };
            if (excluded(combo, sheet.excluded)) {
              return React.createElement('div', { key: column.id, className: 'sb-matrix-cell' }, React.createElement('span', { className: 'sb-matrix-na' }, 'n/a'));
            }
            const props: Record<string, unknown> = { ...combo };
            if (column.id === 'disabled') props.disabled = true;
            if (column.id === 'loading') props.loading = true;
            if (column.id === 'hover' || column.id === 'focus') props['data-preview'] = column.id;
            if (String(combo.size ?? '').startsWith('icon')) props['aria-label'] = sheet.component;
            return React.createElement(
              'div',
              { key: column.id, className: 'sb-matrix-cell' },
              React.createElement(sheet.tag, props, String(combo.size ?? '').startsWith('icon') ? null : sheet.component),
            );
          }),
        ),
      ),
    ),
    sheet.tag !== 'sb-button'
      ? React.createElement('p', { className: 'sb-docs-note' }, 'Hover and Focus match Default until this component adds the same preview attributes as Button.')
      : null,
  );
}

export function SketchbookDocsPage() {
  const meta = useOf('meta') as { preparedMeta?: { parameters?: { docs?: SketchbookDocs } } };
  const docs = meta.preparedMeta?.parameters?.docs ?? {};
  const sheet = docs.sketchbookSheet;
  const [codeOpen, setCodeOpen] = React.useState(false);
  return React.createElement(
    React.Fragment,
    null,
    React.createElement(Title),
    React.createElement(Description),
    React.createElement(
      'div',
      { className: 'sb-specimen-plate', id: 'specimen' },
      React.createElement('div', { className: 'sb-specimen-canvas' }, React.createElement(Primary)),
      React.createElement(
        'div',
        { className: 'sb-specimen-code' },
        React.createElement('button', { type: 'button', className: 'sb-code-toggle', onClick: () => setCodeOpen((open) => !open) }, codeOpen ? 'Hide code' : 'Show code'),
        codeOpen ? React.createElement(Source) : null,
      ),
    ),
    sheet ? React.createElement(Matrix, { sheet }) : null,
    sheet && Object.keys(sheet.tokens).length
      ? React.createElement(
          'section',
          { className: 'sb-docs-block', id: 'tokens' },
          React.createElement('h2', null, 'Tokens'),
          React.createElement(
            'table',
            { className: 'sb-token-table' },
            React.createElement('thead', null, React.createElement('tr', null, ['Token', 'Value', 'CSS variable'].map((head) => React.createElement('th', { key: head, scope: 'col' }, head)))),
            React.createElement(
              'tbody',
              null,
              Object.entries(sheet.tokens).map(([name, alias]) =>
                React.createElement(
                  'tr',
                  { key: name },
                  React.createElement('th', { scope: 'row' }, React.createElement('code', null, name), React.createElement('div', null, alias)),
                  React.createElement('td', null, React.createElement(TokenValue, { name })),
                  React.createElement(
                    'td',
                    null,
                    React.createElement(
                      'button',
                      {
                        type: 'button',
                        className: 'sb-copy-chip',
                        onClick: async (event: React.MouseEvent<HTMLButtonElement>) => {
                          const button = event.currentTarget;
                          await navigator.clipboard.writeText(cssVar(name)).catch(() => undefined);
                          button.textContent = `Copied ${cssVar(name)}`;
                          window.setTimeout(() => {
                            button.textContent = 'Copy';
                          }, 1200);
                        },
                      },
                      'Copy',
                    ),
                  ),
                ),
              ),
            ),
          ),
        )
      : null,
    sheet?.usage.length
      ? React.createElement(
          'section',
          { className: 'sb-docs-block', id: 'usage' },
          React.createElement('h2', null, 'Do and Don\'t'),
          React.createElement(
            'div',
            { className: 'sb-usage' },
            sheet.usage.map((pair) =>
              React.createElement(
                React.Fragment,
                { key: pair.do },
                React.createElement('article', { className: 'sb-usage-do' }, React.createElement('p', { className: 'sb-usage-label' }, 'Do'), React.createElement('p', null, pair.do)),
                React.createElement('article', { className: 'sb-usage-dont' }, React.createElement('p', { className: 'sb-usage-label' }, 'Don\'t'), React.createElement('p', null, pair.dont || '—')),
              ),
            ),
          ),
        )
      : null,
    sheet && (Object.keys(sheet.keyboard).length || sheet.aria.length)
      ? React.createElement(
          'section',
          { className: 'sb-docs-block', id: 'keyboard' },
          React.createElement('h2', null, 'Keyboard and ARIA'),
          React.createElement(
            'ul',
            { className: 'sb-keyboard' },
            Object.entries(sheet.keyboard).map(([key, action]) =>
              React.createElement('li', { key }, React.createElement('sb-kbd', null, key), React.createElement('span', null, action)),
            ),
          ),
          React.createElement('ul', null, sheet.aria.map((note) => React.createElement('li', { key: note }, note))),
        )
      : null,
    React.createElement('section', { className: 'sb-docs-block', id: 'controls' }, React.createElement('h2', null, 'Controls'), React.createElement(Controls)),
    docs.sketchbookAnatomy
      ? React.createElement('section', { className: 'sb-docs-anatomy' }, React.createElement('h2', null, 'Anatomy'), React.createElement('pre', null, docs.sketchbookAnatomy))
      : null,
    docs.sketchbookContract
      ? React.createElement(
          'details',
          { className: 'sb-docs-contract' },
          React.createElement('summary', null, 'Contract'),
          React.createElement('pre', null, docs.sketchbookContract),
        )
      : null,
  );
}
