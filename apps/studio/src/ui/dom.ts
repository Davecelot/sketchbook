import { parseInlineCode } from '../shared/inline-code.js';
import { parseMarkdown, type MdInline } from '../shared/markdown.js';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

export function svg<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string> = {}): SVGElementTagNameMap[K] {
  const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

export function clear(node: Element): void {
  while (node.firstChild) node.removeChild(node.firstChild);
}

function appendMarkdownInline(host: HTMLElement, parts: MdInline[]): void {
  for (const part of parts) {
    if (part.type === 'text') host.append(document.createTextNode(part.value));
    else if (part.type === 'code') {
      const code = document.createElement('code');
      code.textContent = part.value;
      host.append(code);
    } else if (part.type === 'strong') {
      const strong = document.createElement('strong');
      appendMarkdownInline(strong, part.children);
      host.append(strong);
    } else if (part.type === 'em') {
      const em = document.createElement('em');
      appendMarkdownInline(em, part.children);
      host.append(em);
    } else if (part.type === 'link') {
      const link = document.createElement('a');
      link.href = part.href;
      link.rel = 'noreferrer noopener';
      if (/^https?:\/\//i.test(part.href)) link.target = '_blank';
      appendMarkdownInline(link, part.children);
      host.append(link);
    }
  }
}

export function appendMarkdown(host: HTMLElement, text: string): void {
  for (const block of parseMarkdown(text)) {
    if (block.type === 'heading') {
      const heading = document.createElement(`h${block.level}`);
      heading.className = 'md-heading';
      appendMarkdownInline(heading, block.children);
      host.append(heading);
    } else if (block.type === 'paragraph') {
      const p = document.createElement('p');
      appendMarkdownInline(p, block.children);
      host.append(p);
    } else if (block.type === 'code') {
      const pre = document.createElement('pre');
      pre.className = 'md-code';
      const code = document.createElement('code');
      code.textContent = block.value;
      pre.append(code);
      host.append(pre);
    } else if (block.type === 'list') {
      const list = document.createElement(block.ordered ? 'ol' : 'ul');
      for (const item of block.items) {
        const li = document.createElement('li');
        appendMarkdownInline(li, item);
        list.append(li);
      }
      host.append(list);
    } else if (block.type === 'quote') {
      const quote = document.createElement('blockquote');
      appendMarkdownInline(quote, block.children);
      host.append(quote);
    }
  }
}

export function appendInline(host: HTMLElement, text: string): void {
  for (const part of parseInlineCode(text)) {
    if (part.type === 'code') {
      const code = document.createElement('code');
      code.textContent = part.value;
      host.append(code);
    } else host.append(document.createTextNode(part.value));
  }
}

const COLOR = /^(#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})|rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+(?:\s*,\s*[\d.]+)?\s*\)|hsla?\(\s*[\d.]+\s*,\s*[\d.]+%\s*,\s*[\d.]+%(?:\s*,\s*[\d.]+)?\s*\))$/i;

export function safeCssColor(value: string | null | undefined): string | null {
  if (!value) return null;
  const trimmed = value.trim();
  return COLOR.test(trimmed) ? trimmed : null;
}

export function shortValue(value: string | null | undefined): string {
  if (!value) return '—';
  return value.length > 14 ? `${value.slice(0, 13)}…` : value;
}
