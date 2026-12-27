import { clear, el } from './dom.js';

const TAG = /^sb-[a-z0-9-]+$/;
const ATTR = /^[a-z][a-z0-9-]*$/;

interface PreviewSpec {
  attrs?: Record<string, string>;
  slot?: string;
  children?: Array<{ tag: string; slot?: string; attrs?: Record<string, string> }>;
  fallback?: string;
}

const RECIPES: Record<string, PreviewSpec> = {
  'sb-button': { slot: 'Button' },
  'sb-badge': { slot: 'Badge' },
  'sb-input': { attrs: { label: 'Email', placeholder: 'name@example.com' } },
  'sb-textarea': { attrs: { label: 'Notes' }, slot: '' },
  'sb-checkbox': { attrs: { label: 'Accept terms' } },
  'sb-switch': { attrs: { label: 'Notifications' } },
  'sb-alert': { slot: 'Workspace status is current.' },
  'sb-spinner': {},
  'sb-progress': { attrs: { value: '40' } },
  'sb-separator': {},
  'sb-kbd': { slot: '⌘K' },
  'sb-skeleton': {},
  'sb-slider': { attrs: { label: 'Volume' } },
  'sb-toggle': { slot: 'Toggle' },
  'sb-avatar': { attrs: { name: 'Ada Lovelace' } },
  'sb-card': { slot: 'Card preview' },
  'sb-empty': {
    children: [
      { tag: 'sb-empty-header', slot: '' },
    ],
    fallback: 'Empty state preview needs slotted title content.',
  },
};

function applyAttrs(node: HTMLElement, attrs: Record<string, string> | undefined): void {
  if (!attrs) return;
  for (const [key, value] of Object.entries(attrs)) {
    if (!ATTR.test(key)) continue;
    node.setAttribute(key, value);
  }
}

export function renderComponentPreview(host: HTMLElement, tag: string, theme: string): void {
  clear(host);
  host.setAttribute('data-theme', theme === 'dark' ? 'dark' : 'light');
  host.classList.add('component-preview');
  host.toggleAttribute('data-block', /^(sb-alert|sb-accordion|sb-card|sb-table|sb-empty|sb-progress|sb-tabs|sb-breadcrumb|sb-pagination)$/.test(tag));
  if (!TAG.test(tag)) {
    host.append(el('p', { class: 'meta' }, 'This component does not have a renderable preview.'));
    return;
  }
  if (!customElements.get(tag)) {
    host.append(el('p', { class: 'meta' }, 'This component is not registered in the Studio preview bundle.'));
    return;
  }
  const recipe = RECIPES[tag];
  if (!recipe) {
    const node = document.createElement(tag);
    host.append(node);
    host.append(el('p', { class: 'meta' }, 'Preview uses the component with its default args and slots. Add content in the workspace to complete the example.'));
    return;
  }
  if (recipe.fallback && !recipe.slot && !recipe.children?.length) {
    host.append(el('p', { class: 'meta' }, recipe.fallback));
    return;
  }
  const node = document.createElement(tag);
  applyAttrs(node, recipe.attrs);
  if (recipe.slot) node.textContent = recipe.slot;
  for (const child of recipe.children ?? []) {
    if (!TAG.test(child.tag) && !/^sb-[a-z0-9-]+$/.test(child.tag)) continue;
    const nested = document.createElement(child.tag);
    applyAttrs(nested, child.attrs);
    if (child.slot) nested.textContent = child.slot;
    node.append(nested);
  }
  host.append(node);
  if (recipe.fallback) host.append(el('p', { class: 'meta' }, recipe.fallback));
}

export function applyPreviewControls(
  host: HTMLElement,
  tag: string,
  attrs: Record<string, string>,
  slot: string | undefined,
): void {
  if (!TAG.test(tag)) return;
  const node = host.querySelector<HTMLElement>(tag);
  if (!node) return;
  for (const [raw, value] of Object.entries(attrs)) {
    const name = raw.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase());
    if (!ATTR.test(name) || name.startsWith('on')) continue;
    if (value === '' || value === 'false') node.removeAttribute(name);
    else if (value === 'true') node.setAttribute(name, '');
    else node.setAttribute(name, value);
  }
  if (slot !== undefined && !node.children.length) node.textContent = slot;
}

function serializeAttrs(node: HTMLElement): string {
  const parts: string[] = [];
  for (const attr of Array.from(node.attributes)) {
    if (!ATTR.test(attr.name) || attr.name.startsWith('on')) continue;
    parts.push(attr.value === '' ? attr.name : `${attr.name}="${attr.value.replaceAll('"', '&quot;')}"`);
  }
  return parts.join(' ');
}

function serializeChildren(node: HTMLElement): string {
  if (!node.children.length) return node.textContent ?? '';
  let body = '';
  for (const child of Array.from(node.children)) {
    if (!(child instanceof HTMLElement) && typeof (child as HTMLElement).tagName !== 'string') continue;
    const el = child as HTMLElement;
    const tag = el.tagName.toLowerCase();
    if (!TAG.test(tag) && !/^sb-[a-z0-9-]+$/.test(tag)) continue;
    const attrs = serializeAttrs(el);
    const inner = serializeChildren(el);
    body += attrs ? `<${tag} ${attrs}>${inner}</${tag}>` : `<${tag}>${inner}</${tag}>`;
  }
  return body;
}

export function serializePreviewSnippet(host: HTMLElement, tag: string): string {
  if (!TAG.test(tag)) return '';
  const node = host.querySelector<HTMLElement>(tag);
  if (!node) return '';
  const attrs = serializeAttrs(node);
  const body = serializeChildren(node);
  return attrs ? `<${tag} ${attrs}>${body}</${tag}>` : `<${tag}>${body}</${tag}>`;
}
