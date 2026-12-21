import type { Meta, StoryObj } from '@storybook/web-components-vite';
import { html } from 'lit';

import registry from '../../spec/registry.json';
const kits = Object.values(import.meta.glob<{ kits: unknown[] }>('../../harness/kits/index.json', { eager: true, import: 'default' }))[0] ?? { kits: [] };
import { version } from '../../package.json';
import './docs.css';

const meta: Meta = {
  title: 'Welcome',
  tags: ['!autodocs'],
  parameters: { layout: 'fullscreen', controls: { disable: true }, options: { showPanel: false } },
};
export default meta;

const foundationCount = Object.keys(import.meta.glob('./foundations/*.stories.ts')).length;
const presets = [
  ['atelier-sienna', 'Atelier Sienna'],
  ['civic-slate', 'Civic Slate'],
  ['forest-ink', 'Forest Ink'],
  ['signal-cobalt', 'Signal Cobalt'],
] as const;

const applyPreset = (value: string) => {
  if (value === 'atelier-sienna') document.documentElement.removeAttribute('data-brand-preset');
  else document.documentElement.setAttribute('data-brand-preset', value);
  const readout = document.querySelector('[data-token-readout]');
  if (readout) readout.textContent = liveReadout();
  else queueMicrotask(() => {
    const later = document.querySelector('[data-token-readout]');
    if (later) later.textContent = liveReadout();
  });
};

const applyRadius = (value: string) => {
  document.documentElement.setAttribute('data-preview-radius', value);
  const readout = document.querySelector('[data-token-readout]');
  if (readout) readout.textContent = liveReadout();
};

const liveReadout = () => {
  const style = getComputedStyle(document.documentElement);
  return ['--sb-color-primary', '--sb-radius-control', '--sb-color-background']
    .map((name) => `${name}: ${style.getPropertyValue(name).trim()}`)
    .join('   ');
};

const activePreset = () => document.documentElement.getAttribute('data-brand-preset') || 'atelier-sienna';

const syncWorkbench = () => {
  const preset = activePreset();
  document.querySelectorAll<HTMLSelectElement>('[data-brand-select]').forEach((select) => {
    select.value = preset;
  });
  document.querySelectorAll('[data-token-readout]').forEach((readout) => {
    readout.textContent = liveReadout();
  });
};

const tile = (href: string, title: string, specimen: unknown) =>
  html`<a class="sb-artifact" href=${href}><strong>${title}</strong>${specimen}</a>`;

if (typeof MutationObserver !== 'undefined') {
  new MutationObserver(syncWorkbench).observe(document.documentElement, { attributes: true, attributeFilter: ['data-brand-preset', 'data-theme'] });
}

export const Welcome: StoryObj = {
  render: () => html`<main class="sb-welcome">
    <h1>Sketchbook</h1>
    <p class="lead">Contract-first design system engine.</p>
    <p class="sb-ledger">
      v${version} · ${foundationCount} Foundations · ${registry.components.length} Components · ${kits.kits.length} Pattern Kits · Contract-verified
    </p>
    <div class="sb-welcome-actions">
      <sb-button href="./?path=/docs/components-button--docs">Explore Components</sb-button>
      <sb-button variant="tertiary" href="./?path=/story/contracts--contracts">Read Contracts</sb-button>
    </div>
    <section class="sb-workbench" aria-labelledby="sb-workbench-title">
      <h2 id="sb-workbench-title">One Source</h2>
      <div class="sb-stage">
        <sb-card>
          <sb-card-header>
            <sb-card-title>North region</sb-card-title>
            <sb-card-description>A short review before the weekly summary goes out.</sb-card-description>
          </sb-card-header>
          <sb-card-content class="sb-workbench-body">
            <sb-input label="Workspace" value="North region"></sb-input>
            <sb-switch label="Send weekly summary" selected></sb-switch>
            <div class="sb-workbench-actions">
              <sb-button>Save changes</sb-button>
              <sb-button variant="tertiary">Cancel</sb-button>
            </div>
          </sb-card-content>
        </sb-card>
      </div>
      <div class="sb-workbench-bar">
        <label>
          Brand preset
          <select data-brand-select @change=${(event: Event) => applyPreset((event.target as HTMLSelectElement).value)}>
            ${presets.map(([value, title]) => html`<option value=${value} ?selected=${activePreset() === value}>${title}</option>`)}
          </select>
        </label>
        <div class="sb-radius" role="group" aria-label="Radius">
          ${['0', '6', '12'].map((value) => html`<button type="button" @click=${() => applyRadius(value)}>${value}</button>`)}
        </div>
      </div>
      <p class="sb-readout" data-token-readout>${liveReadout()}</p>
    </section>
    <nav class="sb-artifacts" aria-label="Showcase sections">
      ${tile(
        './?path=/story/foundations-color--color',
        'Foundations',
        html`<span class="sb-mini-ramp" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></span><span class="sb-mini-type">Aa</span>`,
      )}
      ${tile(
        './?path=/docs/components-button--docs',
        'Components',
        html`<span class="sb-mini-controls"><sb-button size="small">Save</sb-button><sb-switch label="Alerts"></sb-switch><sb-badge>New</sb-badge></span>`,
      )}
      ${tile(
        './?path=/story/patterns-overview--overview',
        'Patterns',
        html`<span class="sb-mini-kpis"><span>$48,200</span><span>1,284</span><span>36</span><span>1.8%</span></span>`,
      )}
      ${tile(
        './?path=/story/contracts--contracts',
        'Contracts',
        html`<code class="sb-mini-contract">component → semantic → foundation</code>`,
      )}
    </nav>
  </main>`,
};
