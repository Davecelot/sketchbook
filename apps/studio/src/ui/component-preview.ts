import { clear, el } from './dom.js';

const ATTR = /^[a-z][a-z0-9-]*$/;
const PREFIX = /^[a-z][a-z0-9]*$/;
const NATIVE = new Set(['option', 'optgroup']);
const BLOCK = /-(alert|accordion|card|table|empty|progress|tabs|breadcrumb|pagination)$/;

interface ExampleNode {
  tag?: string;
  attrs?: Record<string, string | number | boolean>;
  slot?: string;
  properties?: Record<string, unknown>;
  children?: ExampleNode[];
}

interface Example extends ExampleNode {
  name?: string;
}

let previewPrefix = 'sb';
let previewBuilt = true;
let lastExample: Example | null = null;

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

function resolveTag(tag: string, prefix = previewPrefix): string {
  if (NATIVE.has(tag)) return tag;
  if (tag.startsWith(`${prefix}-`)) return tag;
  const prefixed = `${prefix}-${tag}`;
  if (typeof customElements !== 'undefined' && customElements.get(prefixed)) return prefixed;
  const cut = tag.indexOf('-');
  if (cut > 0) {
    const remapped = `${prefix}-${tag.slice(cut + 1)}`;
    if (typeof customElements !== 'undefined' && customElements.get(remapped) && !customElements.get(tag)) return remapped;
  }
  return prefixed;
}

function allowedTag(tag: string): boolean {
  return NATIVE.has(tag) || tagPattern().test(tag);
}

function asExample(value: unknown): Example | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return value as Example;
}

function examplesOf(contract?: Record<string, unknown> | null): Example[] {
  const raw = contract?.examples;
  if (!Array.isArray(raw)) return [];
  return raw.map(asExample).filter((item): item is Example => Boolean(item));
}

function fallbackExample(tag: string, contract?: Record<string, unknown> | null): Example {
  const props = contract && typeof contract.props === 'object' && contract.props && !Array.isArray(contract.props)
    ? contract.props as Record<string, { type?: unknown; default?: unknown; required?: unknown }>
    : {};
  const attrs: Record<string, string> = {};
  for (const [name, spec] of Object.entries(props)) {
    if (name === 'href' || spec?.default == null || spec.default === '') continue;
    const type = String(spec.type ?? '');
    if (type === 'boolean') attrs[name] = spec.default === true ? 'true' : 'false';
    else if (type === 'variant' || type === 'text' || type === 'number') attrs[name] = String(spec.default);
  }
  if (props.label && !attrs.label) attrs.label = String(contract?.component ?? 'Preview');
  const slot = Object.values(props).some((spec) => spec.type === 'slot')
    ? String(contract?.component ?? tag)
    : undefined;
  return { attrs, slot };
}

function exampleFor(tag: string, contract?: Record<string, unknown> | null): Example {
  return examplesOf(contract)[0] ?? fallbackExample(tag, contract);
}

function applyAttrs(node: HTMLElement, attrs: Record<string, string | number | boolean> | undefined): void {
  if (!attrs) return;
  for (const [key, value] of Object.entries(attrs)) {
    if (!ATTR.test(key) || key.startsWith('on')) continue;
    if (value === false || value === '') node.removeAttribute(key);
    else if (value === true) node.setAttribute(key, '');
    else node.setAttribute(key, String(value));
    const prop = key.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
    if (prop in node) (node as unknown as Record<string, unknown>)[prop] = value === '' ? '' : value;
  }
}

function applyProperties(node: HTMLElement, properties: Record<string, unknown> | undefined): void {
  if (!properties) return;
  for (const [key, value] of Object.entries(properties)) {
    if (!/^[A-Za-z][A-Za-z0-9]*$/.test(key)) continue;
    (node as unknown as Record<string, unknown>)[key] = value;
  }
}

function escapeAttr(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;');
}

function nodeMarkup(tag: string, example: ExampleNode): string {
  const parts: string[] = [];
  for (const [raw, value] of Object.entries(example.attrs ?? {})) {
    const name = raw.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
    if (!ATTR.test(name) || name.startsWith('on')) continue;
    if (value === false || value === '') continue;
    parts.push(value === true ? name : `${name}="${escapeAttr(String(value))}"`);
  }
  const kids = (example.children ?? []).map((child) => {
    const childTag = resolveTag(String(child.tag ?? ''));
    return allowedTag(childTag) ? nodeMarkup(childTag, child) : '';
  }).join('');
  const body = kids || example.slot || '';
  return parts.length ? `<${tag} ${parts.join(' ')}>${body}</${tag}>` : `<${tag}>${body}</${tag}>`;
}

export function fallbackPreviewSnippet(tag: string, attrs: Record<string, string> = {}, slot = '', prefix = previewPrefix, contract?: Record<string, unknown> | null): string {
  if (!tagPattern(prefix).test(tag)) return '';
  const example = exampleFor(tag, contract);
  return nodeMarkup(tag, { ...example, attrs: { ...(example.attrs ?? {}), ...attrs }, slot: slot || example.slot });
}

function emptyState(host: HTMLElement, message: string): void {
  host.append(el('p', { class: 'meta preview-empty' }, message));
}

function buildNode(example: ExampleNode, fallbackTag: string): HTMLElement {
  const tag = resolveTag(String(example.tag ?? fallbackTag));
  if (!allowedTag(tag)) throw new Error('Preview example uses an unsupported tag.');
  const node = document.createElement(tag);
  if (BLOCK.test(tag)) node.classList.add('preview-block');
  applyAttrs(node, example.attrs);
  applyProperties(node, example.properties);
  if (example.slot && !(example.children ?? []).length) node.textContent = example.slot;
  for (const child of example.children ?? []) node.append(buildNode(child, String(child.tag ?? '')));
  return node;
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
  lastExample = exampleFor(tag, contract);
  if (!tagPattern().test(tag)) {
    emptyState(host, 'This component does not have a renderable preview.');
    return;
  }
  if (!previewBuilt || !customElements.get(tag)) {
    emptyState(host, previewBuilt
      ? 'This component is not registered in the workspace preview bundle.'
      : 'Build the workspace to preview live components (npm run build). Copy HTML and Copy snippet still produce valid markup.');
    return;
  }
  try {
    const node = buildNode({ ...lastExample, tag }, tag);
    host.append(node);
  } catch {
    clear(host);
    emptyState(host, 'Add a preview example to this contract');
  }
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
    const prop = name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
    if (prop in node) {
      const current = (node as unknown as Record<string, unknown>)[prop];
      (node as unknown as Record<string, unknown>)[prop] = value === 'true' ? true : value === 'false' || (value === '' && typeof current === 'boolean') ? false : value;
    }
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
    if (!allowedTag(tag)) continue;
    const attrs = serializeAttrs(nested);
    const inner = serializeChildren(nested);
    body += attrs ? `<${tag} ${attrs}>${inner}</${tag}>` : `<${tag}>${inner}</${tag}>`;
  }
  return body;
}

export function serializePreviewSnippet(host: HTMLElement, tag: string, fallback?: { attrs?: Record<string, string>; slot?: string; contract?: Record<string, unknown> | null }): string {
  if (!tagPattern().test(tag)) return '';
  const node = host.querySelector<HTMLElement>(tag);
  if (!node) return fallbackPreviewSnippet(tag, fallback?.attrs ?? {}, fallback?.slot ?? '', previewPrefix, fallback?.contract);
  const attrs = serializeAttrs(node);
  const body = serializeChildren(node);
  return attrs ? `<${tag} ${attrs}>${body}</${tag}>` : `<${tag}>${body}</${tag}>`;
}
