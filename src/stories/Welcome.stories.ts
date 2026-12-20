import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';

import './docs.css';

const meta: Meta = {
  title: 'Welcome',
  tags: ['!autodocs'],
  parameters: { layout: 'fullscreen', controls: { disable: true } },
};
export default meta;

const jump = (href: string, title: string, note: string) =>
  html`<a href=${href}><strong>${title}</strong><span>${note}</span></a>`;

export const Page: StoryObj = {
  render: () => html`<main class="sb-welcome">
    <h1>Sketchbook</h1>
    <p class="lead">Contract-first design system engine.</p>
    <div class="sb-specimen-strip" aria-label="Live component specimens">
      <sb-button>Save</sb-button>
      <sb-input aria-label="Email" placeholder="Email"></sb-input>
      <sb-switch label="Alerts"></sb-switch>
      <sb-badge>New</sb-badge>
    </div>
    <nav class="sb-jump" aria-label="Showcase sections">
      ${jump('./?path=/story/foundations-color--page', 'Foundations', 'Tokens, type, space')}
      ${jump('./?path=/docs/components-button--docs', 'Components', 'Live previews')}
      ${jump('./?path=/story/patterns-dashboard--default', 'Patterns', 'Eight kits')}
      ${jump('./?path=/story/contracts--page', 'Contracts', 'Spec overview')}
    </nav>
  </main>`,
};
