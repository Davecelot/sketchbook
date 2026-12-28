import { clear, el } from './dom.js';

const ATTR = /^[a-z][a-z0-9-]*$/;
const PREFIX = /^[a-z][a-z0-9]*$/;

interface PreviewSpec {
  attrs?: Record<string, string>;
  slot?: string;
  children?: Array<{ tag: string; slot?: string; attrs?: Record<string, string> }>;
  fallback?: string;
}

const RECIPES: Record<string, PreviewSpec> = {
  button: { slot: 'Button' },
  badge: { slot: 'Badge' },
  input: { attrs: { label: 'Email', placeholder: 'name@example.com' } },
  textarea: { attrs: { label: 'Notes' }, slot: '' },
  checkbox: { attrs: { label: 'Accept terms' } },
  switch: { attrs: { label: 'Notifications' } },
  alert: { slot: 'Workspace status is current.' },
  spinner: {},
  progress: { attrs: { value: '40' } },
  separator: {},
  kbd: { slot: '⌘K' },
  skeleton: {},
  slider: { attrs: { label: 'Volume' } },
  toggle: { slot: 'Toggle' },
  avatar: { attrs: { name: 'Ada Lovelace' } },
  card: { slot: 'Card preview' },
  empty: {
    children: [{ tag: 'empty-header', slot: '' }],
    fallback: 'Empty state preview needs slotted title content.',
  },
};

const BLOCK = /-(alert|accordion|card|table|empty|progress|tabs|breadcrumb|pagination)$/;

let previewPrefix = 'sb';
let previewBuilt = true;

export function setPreviewRuntime(prefix: string, built: boolean): void {
  previewPrefix = PREFIX.test(prefix) ? prefix : 'sb';
  previewBuilt = built;
}

export function previewPrefixValue(): string {
  return previewPrefix;
}

function tagPattern(prefix = previewPrefix): RegExp {
  return new RegExp(`^${prefix}-[a-z0-9-]+$`);
}

function componentKey(tag: string, prefix = previewPrefix): string {
  return tag.startsWith(`${prefix}-`) ? tag.slice(prefix.length + 1) : tag;
}

function recipeFor(tag: string, contract?: Record<string, unknown> | null): PreviewSpec {
  const named = RECIPES[componentKey(tag)];
  if (named) return named;
  const props = contract && typeof contract.props === 'object' && contract.props && !Array.isArray(contract.props)
    ? contract.props as Record<string, { type?: unknown; default?: unknown }>
    : {};
  const attrs: Record<string, string> = {};
  for (const [name, spec] of Object.entries(props)) {
    if (name === 'href' || spec?.default == null) continue;
    const type = String(spec.type ?? '');
    if (type === 'boolean') attrs[name] = spec.default === true ? 'true' : 'false';
    else if (type === 'variant' || type === 'text') attrs[name] = String(spec.default);
  }
  const slot = componentKey(tag).replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
  return { attrs, slot };
}

function applyAttrs(node: HTMLElement, attrs: Record<string, string> | undefined): void {
  if (!attrs) return;
  for (const [key, value] of Object.entries(attrs)) {
    if (!ATTR.test(key)) continue;
    node.setAttribute(key, value);
  }
}

function escapeAttr(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
}

export function fallbackPreviewSnippet(tag: string, attrs: Record<string, string> = {}, slot = '', prefix = previewPrefix): string {
  if (!tagPattern(prefix).test(tag)) return '';
  const recipe = recipeFor(tag);
  const merged = { ...(recipe.attrs ?? {}), ...attrs };
  const parts: string[] = [];
  for (const [raw, value] of Object.entries(merged)) {
    const name = raw.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
    if (!ATTR.test(name) || name.startsWith('on')) continue;
    if (value === '' || value === 'false') continue;
    parts.push(value === 'true' ? name : `${name}="${escapeAttr(value)}"`);
  }
  const body = slot || recipe.slot || '';
  return parts.length ? `<${tag} ${parts.join(' ')}>${body}</${tag}>` : `<${tag}>${body}</${tag}>`;
}

export function renderComponentPreview(
  host: HTMLElement,
  tag: string,
  theme: string,
  contract?: Record<string, unknown> | null,
): void {
  clear(host);
  host.setAttribute('data-theme', theme === 'dark' ? 'dark' : 'light');
  host.classList.add('component-preview');
  host.toggleAttribute('data-block', BLOCK.test(tag));
  if (!tagPattern().test(tag)) {
    host.append(el('p', { class: 'meta' }, 'This component does not have a renderable preview.'));
    return;
  }
  if (!previewBuilt || !customElements.get(tag)) {
    host.append(el('p', { class: 'meta preview-unbuilt' }, previewBuilt
      ? 'This component is not registered in the workspace preview bundle.'
      : 'Build the workspace to preview live components (npm run build). Copy HTML and Copy snippet still produce valid markup.'));
    return;
  }
  const recipe = recipeFor(tag, contract);
  if (recipe.fallback && !recipe.slot && !recipe.children?.length) {
    host.append(el('p', { class: 'meta' }, recipe.fallback));
    return;
  }
  const node = document.createElement(tag);
  if (BLOCK.test(tag)) node.classList.add('preview-block');
  applyAttrs(node, recipe.attrs);
  if (recipe.slot) node.textContent = recipe.slot;
  for (const child of recipe.children ?? []) {
    const childTag = child.tag.includes('-') ? child.tag : `${previewPrefix}-${child.tag}`;
    if (!tagPattern().test(childTag)) continue;
    const nested = document.createElement(childTag);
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
  if (!tagPattern().test(tag)) return;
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
    if (!ATTR.test(attr.name) || attr.name.startsWith('on') || attr.name === 'class') continue;
    parts.push(attr.value === '' ? attr.name : `${attr.name}="${attr.value.replaceAll('"', '&quot;')}"`);
  }
  return parts.join(' ');
}

function serializeChildren(node: HTMLElement): string {
  if (!node.children.length) return node.textContent ?? '';
  let body = '';
  for (const child of Array.from(node.children)) {
    if (!(child instanceof HTMLElement) && typeof (child as HTMLElement).tagName !== 'string') continue;
    const nested = child as HTMLElement;
    const tag = nested.tagName.toLowerCase();
    if (!tagPattern().test(tag)) continue;
    const attrs = serializeAttrs(nested);
    const inner = serializeChildren(nested);
    body += attrs ? `<${tag} ${attrs}>${inner}</${tag}>` : `<${tag}>${inner}</${tag}>`;
  }
  return body;
}

export function serializePreviewSnippet(host: HTMLElement, tag: string, fallback?: { attrs?: Record<string, string>; slot?: string }): string {
  if (!tagPattern().test(tag)) return '';
  const node = host.querySelector<HTMLElement>(tag);
  if (!node) return fallbackPreviewSnippet(tag, fallback?.attrs ?? {}, fallback?.slot ?? '');
  const attrs = serializeAttrs(node);
  const body = serializeChildren(node);
  return attrs ? `<${tag} ${attrs}>${body}</${tag}>` : `<${tag}>${body}</${tag}>`;
}
