import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';

import './docs.css';

const meta: Meta = {
  title: 'Patterns/Overview',
  tags: ['!autodocs'],
  parameters: { layout: 'fullscreen', controls: { disable: true }, options: { showPanel: false } },
};
export default meta;

const kitIndex = Object.values(
  import.meta.glob<{ kits: { id: string; title: string; summary: string }[] }>('../../harness/kits/index.json', { eager: true, import: 'default' }),
)[0] ?? { kits: [] };

const storyId = (title: string) => `patterns-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}--default`;

const thumb = (id: string) => {
  if (id === 'dashboard') {
    return html`<span class="sb-mini-kpi-strip">
      ${[
        ['Revenue', '$48,200', '72%'],
        ['Customers', '1,284', '54%'],
        ['Orders', '36', '38%'],
        ['Refunds', '1.8%', '18%'],
      ].map(
        ([label, value, width]) => html`<span class="sb-mini-kpi">
          <span>${label}</span>
          <strong>${value}</strong>
          <span class="sb-mini-kpi-bar" style=${`inline-size:${width}`}></span>
        </span>`,
      )}
    </span>`;
  }
  if (id === 'sign-in') {
    return html`<span class="sb-mini-controls"><sb-input label="Email" hide-label placeholder="Email"></sb-input><sb-button size="small">Sign in</sb-button></span>`;
  }
  if (id === 'settings') {
    return html`<span class="sb-mini-controls"><sb-switch label="Email alerts" selected></sb-switch><sb-button size="small" variant="tertiary">Save</sb-button></span>`;
  }
  if (id === 'data-table') {
    return html`<span class="sb-mini-controls"><sb-badge>Paid</sb-badge><sb-badge variant="secondary">Open</sb-badge><sb-button size="small" variant="ghost">Filter</sb-button></span>`;
  }
  if (id === 'profile') {
    return html`<span class="sb-mini-controls"><sb-avatar><sb-avatar-fallback>DV</sb-avatar-fallback></sb-avatar><sb-button size="small" variant="tertiary">Edit</sb-button></span>`;
  }
  if (id === 'docs-article') {
    return html`<span class="sb-mini-contract">Guide · Contents · Next</span>`;
  }
  if (id === 'onboarding') {
    return html`<span class="sb-mini-controls"><sb-button size="small">Continue</sb-button><sb-badge>Step 1</sb-badge></span>`;
  }
  return html`<span class="sb-mini-controls"><sb-input label="Name" hide-label placeholder="Name" disabled></sb-input><sb-badge variant="destructive">Invalid</sb-badge></span>`;
};

export const Overview: StoryObj = {
  render: () => html`<main class="sb-welcome">
    <h1>Patterns</h1>
    <p class="lead">Eight kits composed from the same components. Open a kit to use it at full size.</p>
    <div class="sb-pattern-grid">
      ${kitIndex.kits.map(
        (kit) => html`<a class="sb-pattern-tile" href=${`./?path=/story/${storyId(kit.title)}`}>
          <span class="sb-pattern-thumb">${thumb(kit.id)}</span>
          <strong>${kit.title}</strong>
          <span>${kit.summary}</span>
        </a>`,
      )}
    </div>
  </main>`,
};
