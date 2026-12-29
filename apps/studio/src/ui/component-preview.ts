import { defaultExamples } from '../../../../harness/lib/preview-example-tree.mjs';
import { clear, el } from './dom.js';

const ATTR = /^[a-z][a-z0-9-]*$/;
const PREFIX = /^[a-z][a-z0-9]*$/;
const NATIVE = new Set(['option', 'optgroup', 'li', 'a', 'ul', 'ol', 'span', 'p']);
const BLOCK = /-(alert|accordion|card|table|empty|progress|tabs|breadcrumb|pagination|button-group|input-group|sidebar|scroll-area|stepper|summary-list|field|item)$/;
const BLOCKED_NAME = /^(?:innerhtml|outerhtml|srcdoc|style)$/i;
const URL_ATTR = /^(?:href|src|action|formaction|xlink:href|poster|cite|ping|srcset|data)$/i;
const ALLOWED_SCHEME = /^(?:https?:|mailto:)/i;
const HAS_SCHEME = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;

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
  const generated = defaultExamples((contract ?? { tag }) as Parameters<typeof defaultExamples>[0])[0];
  return generated ?? { slot: String(contract?.component ?? tag) };
}

function exampleFor(tag: string, contract?: Record<string, unknown> | null): Example {
  return examplesOf(contract)[0] ?? fallbackExample(tag, contract);
}

function blockedName(name: string): boolean {
  return BLOCKED_NAME.test(name) || name.toLowerCase().startsWith('on');
}

function normalizeUrl(value: string): string {
  let out = '';
  for (const char of value) {
    const code = char.charCodeAt(0);
    if (code > 32 && code !== 127) out += char;
  }
  return out;
}

function allowedUrlValue(value: unknown): boolean {
  if (typeof value !== 'string') return false;
  const normalized = normalizeUrl(value);
  if (!normalized) return true;
  if (normalized.startsWith('//')) return false;
  if (ALLOWED_SCHEME.test(normalized)) return true;
  return !HAS_SCHEME.test(normalized);
}

function unsafeUrl(name: string, value: unknown): boolean {
  if (!URL_ATTR.test(name)) return false;
  if (name.toLowerCase() === 'srcset') {
    if (typeof value !== 'string') return true;
    return value.split(',').some((part) => !allowedUrlValue(part.trim().split(/\s+/)[0] ?? ''));
  }
  return !allowedUrlValue(value);
}

function applyAttrs(node: HTMLElement, attrs: Record<string, string | number | boolean> | undefined): void {
  if (!attrs) return;
  for (const [key, value] of Object.entries(attrs)) {
    if (!ATTR.test(key) || blockedName(key) || unsafeUrl(key, value)) continue;
    if (value === false || value === '') node.removeAttribute(key);
    else if (value === true) node.setAttribute(key, '');
    else node.setAttribute(key, String(value));
    const prop = key.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
    if (blockedName(prop)) continue;
    if (prop in node) (node as unknown as Record<string, unknown>)[prop] = value === '' ? '' : value;
  }
}

function applyProperties(node: HTMLElement, properties: Record<string, unknown> | undefined): void {
  if (!properties) return;
  for (const [key, value] of Object.entries(properties)) {
    if (!/^[A-Za-z][A-Za-z0-9]*$/.test(key) || blockedName(key)) continue;
    if (URL_ATTR.test(key) && unsafeUrl(key, value)) continue;
    (node as unknown as Record<string, unknown>)[key] = value;
  }
}

function escapeAttr(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function escapeText(value: string): string {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
}

function nodeMarkup(tag: string, example: ExampleNode): string {
  const parts: string[] = [];
  for (const [raw, value] of Object.entries(example.attrs ?? {})) {
    const name = raw.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
    if (!ATTR.test(name) || blockedName(name) || unsafeUrl(name, value)) continue;
    if (value === false || value === '') continue;
    parts.push(value === true ? name : `${name}="${escapeAttr(String(value))}"`);
  }
  const kids = (example.children ?? []).map((child) => {
    const childTag = resolveTag(String(child.tag ?? ''));
    return allowedTag(childTag) ? nodeMarkup(childTag, child) : '';
  }).join('');
  const body = kids || escapeText(example.slot || '');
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
  if (tag.endsWith('-skeleton')) node.classList.add('preview-skeleton');
  applyAttrs(node, example.attrs);
  applyProperties(node, example.properties);
  if (example.attrs?.width != null) node.style.width = `${example.attrs.width}px`;
  if (example.attrs?.height != null) node.style.height = `${example.attrs.height}px`;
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
    if (!ATTR.test(name) || blockedName(name) || unsafeUrl(name, value)) continue;
    if (value === '' || value === 'false') node.removeAttribute(name);
    else if (value === 'true') node.setAttribute(name, '');
    else node.setAttribute(name, value);
    const prop = name.replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
    if (blockedName(prop)) continue;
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
    if (!ATTR.test(attr.name) || blockedName(attr.name) || attr.name === 'class' || unsafeUrl(attr.name, attr.value)) continue;
    parts.push(attr.value === '' ? attr.name : `${attr.name}="${escapeAttr(attr.value)}"`);
  }
  return parts.join(' ');
}

function serializeChildren(node: HTMLElement): string {
  if (!node.children.length) return escapeText(node.textContent ?? '');
  let body = '';
  for (const child of Array.from(node.children)) {
    if (!(child instanceof HTMLElement) && typeof (child as HTMLElement).tagName !== 'string') continue;
    const nested = child as HTMLElement;
    const tag = nested.tagName.toLowerCase();
    if (!allowedTag(tag)) continue;
    const attrs = serializeAttrs(nested);
    const inner = nested.children.length ? serializeChildren(nested) : escapeText(nested.textContent ?? '');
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
