import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';

import registry from '../../spec/registry.json';
import './docs.css';

const meta: Meta = {
  title: 'Contracts',
  tags: ['!autodocs'],
  parameters: { layout: 'fullscreen', controls: { disable: true }, options: { showPanel: false } },
};
export default meta;

const docsId = (name: string) => {
  const special: Record<string, string> = { 'Aspect Ratio': 'components-aspectratio', 'Native Select': 'components-nativeselect' };
  return `${special[name] ?? `components-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}--docs`;
};

export const Contracts: StoryObj = {
  render: () => html`<main class="sb-contracts">
    <h1>Contracts</h1>
    <p class="lead">Each component is specified once. Open its docs page for the live preview, then the collapsed contract.</p>
    <table>
      <thead>
        <tr>
          <th scope="col">Component</th>
          <th scope="col">Status</th>
          <th scope="col">Contract</th>
        </tr>
      </thead>
      <tbody>
        ${registry.components
          .filter((c) => c.path)
          .map(
            (c) => html`<tr>
              <th scope="row"><a href=${`./?path=/docs/${docsId(c.name)}`}>${c.name}</a></th>
              <td>${c.status}</td>
              <td><code>${c.path}/contract.md</code></td>
            </tr>`,
          )}
      </tbody>
    </table>
  </main>`,
};
