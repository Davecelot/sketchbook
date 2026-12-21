import '../generated/css/fonts.css'; // font source (typography.source) before the tokens that name the family
import '../generated/css/tokens.css';
import '../src/index.ts';
import '../src/stories/docs.css';
import './preview.css';
import type { Preview } from '@storybook/web-components-vite';
import { html } from 'lit';

import { SketchbookDocsPage } from './docs-page';

const kitIndex = Object.values(import.meta.glob<{ kits: { id: string; title: string; components: string[] }[] }>('../harness/kits/index.json', { eager: true, import: 'default' }))[0];

// Brands (sketchbook brand build): brands.css scopes each brand under [data-brand]. Both globs are empty with a single brand.
import.meta.glob('../generated/css/brands.css', { eager: true });
const brands = Object.keys(import.meta.glob('../brands/*.brand.json')).map((p) => p.replace(/^.*\//, '').replace('.brand.json', ''));

const PRESETS = [
  { value: 'atelier-sienna', title: 'Atelier Sienna' },
  { value: 'civic-slate', title: 'Civic Slate' },
  { value: 'forest-ink', title: 'Forest Ink' },
  { value: 'signal-cobalt', title: 'Signal Cobalt' },
];

const docsId = (name: string) => `components-${name.replace(/[^a-z0-9]+/g, '-')}--docs`;

const composedFrom = (title: string) => {
  const kit = kitIndex?.kits.find((item) => title === `Patterns/${item.title}` || title.toLowerCase() === `patterns/${item.title.toLowerCase()}`);
  if (!kit) return null;
  return html`<nav class="sb-composed" aria-label="Composed from">
    <span>Composed from</span>
    ${kit.components.map((name) => html`<a href="./?path=/docs/${docsId(name)}">${name}</a>`)}
  </nav>`;
};

/** Mode switch in the toolbar sets data-theme on <html>, the same hook consumers use. */
const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Color mode',
      toolbar: {
        title: 'Mode',
        icon: 'mirror',
        items: [
          { value: 'light', title: 'Light' },
          { value: 'dark', title: 'Dark' },
        ],
        dynamicTitle: true,
      },
    },
    brandPreset: {
      description: 'Brand preset',
      toolbar: { title: 'Brand preset', icon: 'paintbrush', items: PRESETS, dynamicTitle: true },
    },
    direction: {
      description: 'Text direction',
      toolbar: {
        title: 'Direction',
        icon: 'transfer',
        items: [
          { value: 'ltr', title: 'LTR' },
          { value: 'rtl', title: 'RTL' },
        ],
        dynamicTitle: true,
      },
    },
    ...(brands.length ? { brand: { description: 'Brand', toolbar: { title: 'Brand', icon: 'paintbrush', items: ['default', ...brands], dynamicTitle: true } } } : {}),
  },
  initialGlobals: { theme: 'light', direction: 'ltr', brandPreset: 'atelier-sienna', ...(brands.length ? { brand: 'default' } : {}) },
  decorators: [
    (story, context) => {
      const theme = context.globals.theme === 'dark' ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', theme);
      document.documentElement.setAttribute('dir', context.globals.direction === 'rtl' ? 'rtl' : 'ltr');
      const preset = String(context.globals.brandPreset || 'atelier-sienna');
      if (preset === 'atelier-sienna') document.documentElement.removeAttribute('data-brand-preset');
      else document.documentElement.setAttribute('data-brand-preset', preset);
      const brand = context.globals.brand;
      if (brand && brand !== 'default') document.documentElement.setAttribute('data-brand', brand);
      else document.documentElement.removeAttribute('data-brand');
      document.body.style.background = 'var(--sb-color-background)';
      document.body.style.color = 'var(--sb-color-foreground)';
      document.body.style.fontFamily = 'var(--sb-font-family-body)';
      const bar = context.title.startsWith('Patterns/') && context.title !== 'Patterns/Overview' ? composedFrom(context.title) : null;
      return bar ? html`${bar}${story()}` : story();
    },
  ],
  parameters: {
    a11y: { test: 'error' },
    controls: { expanded: true },
    docs: { page: SketchbookDocsPage, toc: true },
    viewport: {
      options: {
        desktop: { name: 'Desktop 1280', styles: { width: '1280px', height: '800px' } },
        tablet: { name: 'Tablet 768', styles: { width: '768px', height: '1024px' } },
        mobile: { name: 'Mobile 390', styles: { width: '390px', height: '844px' } },
      },
    },
    backgrounds: {
      options: {
        paper: { name: 'Paper', value: 'var(--sb-color-background)' },
        muted: { name: 'Muted', value: 'var(--sb-color-muted)' },
        ink: { name: 'Ink', value: 'var(--sb-color-foreground)' },
      },
    },
    options: {
      storySort: {
        order: [
          'Welcome',
          'Foundations',
          'Components',
          ['Actions', 'Inputs', 'Layout', 'Navigation', 'Feedback', 'Data Display'],
          'Patterns',
          ['Overview', 'Dashboard', 'Data Table', 'Docs Article', 'Form States', 'Onboarding', 'Profile', 'Settings', 'Sign In'],
          'Contracts',
        ],
      },
    },
  },
  tags: ['autodocs'],
};
export default preview;
