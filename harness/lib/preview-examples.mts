import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parseJson } from './files.mjs';

export interface PreviewExampleNode {
  tag: string;
  attrs?: Record<string, string | number | boolean>;
  slot?: string;
  properties?: Record<string, unknown>;
  children?: PreviewExampleNode[];
}

export interface PreviewExample {
  name?: string;
  attrs?: Record<string, string | number | boolean>;
  slot?: string;
  properties?: Record<string, unknown>;
  children?: PreviewExampleNode[];
}

interface PropSpec {
  type?: string;
  default?: unknown;
  required?: boolean;
  attribute?: string;
}

interface ContentSpec {
  required?: boolean;
  component?: string;
  multiple?: boolean;
  notes?: string;
}

interface ElementSpec {
  tag?: string;
  summary?: string;
  props?: Record<string, PropSpec>;
  content?: Record<string, ContentSpec>;
}

interface ContractLike {
  component?: string;
  tag?: string;
  summary?: string;
  props?: Record<string, PropSpec>;
  content?: Record<string, ContentSpec>;
  elements?: ElementSpec[];
  examples?: PreviewExample[];
  accessibility?: { accessibleNameSource?: string };
}

const SKIP_CHILD = /-(empty|separator|footer)$/;
const NATIVE = new Set(['option', 'optgroup']);

function attrName(name: string, spec: PropSpec): string {
  if (spec.attribute && !spec.attribute.includes('=')) return spec.attribute;
  return name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
}

function humanize(value: string): string {
  return value.replace(/-/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
}

function prefixOf(tag: string | undefined): string {
  const match = tag?.match(/^([a-z][a-z0-9]*)-/);
  return match?.[1] ?? 'sb';
}

function localTag(tag: string, prefix: string): string {
  if (NATIVE.has(tag)) return tag;
  if (tag.startsWith(`${prefix}-`)) return tag.slice(prefix.length + 1);
  const cut = tag.indexOf('-');
  return cut > 0 ? tag.slice(cut + 1) : tag;
}

function childTags(component: string | undefined, prefix: string): string[] {
  if (!component) return [];
  return component.split(',').map((part) => localTag(part.trim(), prefix)).filter(Boolean);
}

function pickChildren(tags: string[], multiple: boolean | undefined, parent = ''): string[] {
  if (!tags.length) return [];
  if (tags.includes('table-header') || tags.includes('table-body')) {
    return tags.filter((tag) => tag === 'table-caption' || tag === 'table-header' || tag === 'table-body');
  }
  if (tags.includes('dialog-trigger') || tags.includes('dialog-content')) {
    return tags.filter((tag) => tag === 'dialog-trigger' || tag === 'dialog-content');
  }
  if (tags.includes('command-input') || tags.includes('command-list')) {
    return tags.filter((tag) => tag === 'command-input' || tag === 'command-list');
  }
  if (tags.includes('command-group') || tags.includes('command-item')) {
    return tags.includes('command-group') ? ['command-group'] : ['command-item'];
  }
  const usable = tags.filter((tag) => !SKIP_CHILD.test(`-${tag}`));
  const chosen = usable.length ? usable : tags;
  if (multiple) return chosen.slice(0, Math.min(2, chosen.length));
  return chosen.slice(0, 1);
}

function elementMap(contract: ContractLike, prefix: string): Map<string, ElementSpec> {
  const map = new Map<string, ElementSpec>();
  for (const element of contract.elements ?? []) {
    if (!element.tag) continue;
    map.set(localTag(element.tag, prefix), element);
  }
  return map;
}

function defaultAttrs(props: Record<string, PropSpec> | undefined, label: string): Record<string, string | number | boolean> {
  const attrs: Record<string, string | number | boolean> = {};
  for (const [name, spec] of Object.entries(props ?? {})) {
    const attr = attrName(name, spec);
    if (name === 'href') continue;
    if (spec.required || name === 'label' || name === 'name' || name === 'title') {
      if (spec.type === 'boolean') attrs[attr] = spec.default === true;
      else if (spec.type === 'number') attrs[attr] = typeof spec.default === 'number' ? spec.default : 40;
      else attrs[attr] = typeof spec.default === 'string' && spec.default ? spec.default : label;
    } else if ((spec.type === 'variant' || spec.type === 'text' || spec.type === 'number') && spec.default != null && spec.default !== '') {
      attrs[attr] = spec.default as string | number | boolean;
    }
  }
  if (props?.label && (attrs.label == null || attrs.label === '')) attrs.label = label;
  return attrs;
}

function nodeFor(tag: string, elements: Map<string, ElementSpec>, prefix: string, depth: number, index: number, parent = ''): PreviewExampleNode {
  const element = elements.get(tag);
  const label = humanize(tag.split('-').at(-1) ?? tag);
  const node: PreviewExampleNode = { tag };
  const attrs = defaultAttrs(element?.props, `${label} ${index + 1}`);
  if (tag.endsWith('-item') || tag === 'accordion-item' || tag.endsWith('accordion-item')) attrs.value = attrs.value ?? `item-${index + 1}`;
  if (tag === 'radio-group-item' || tag.endsWith('radio-group-item')) {
    attrs.value = attrs.value ?? `option-${index + 1}`;
    attrs.label = attrs.label ?? `Option ${index + 1}`;
  }
  if (tag === 'toggle-group-item' || tag.endsWith('toggle-group-item')) {
    attrs.value = attrs.value ?? `item-${index + 1}`;
    node.slot = `Item ${index + 1}`;
  }
  if (tag === 'command-group') attrs.label = 'Actions';
  if (tag === 'command-item') node.slot = index === 0 ? 'Open overview' : 'Open settings';
  if (tag === 'accordion-trigger') node.slot = index === 0 ? 'What is included?' : 'How do I start?';
  if (tag === 'accordion-content') node.slot = 'A short preview of the section content.';
  if (tag === 'table-head') node.slot = index === 0 ? 'Name' : 'Status';
  if (tag === 'table-cell') node.slot = index === 0 ? 'Ada Lovelace' : 'Ready';
  if (tag === 'table-caption') node.slot = 'Preview rows';
  if (tag === 'dialog-title') node.slot = 'Dialog title';
  if (tag === 'dialog-description') node.slot = 'Dialog description.';
  if (tag === 'tabs-trigger') {
    attrs.value = attrs.value ?? `tab-${index + 1}`;
    node.slot = `Tab ${index + 1}`;
  }
  if (tag === 'tabs-content') {
    attrs.value = attrs.value ?? `tab-${index + 1}`;
    node.slot = `Tab ${index + 1} content`;
  }
  if (Object.keys(attrs).length) node.attrs = attrs;
  if (!node.slot && element?.content?.default && !element.content.default.component) {
    node.slot = element.summary?.split('.')[0] ?? label;
  }
  if (depth < 6) {
    const kids = buildChildren(element?.content, elements, prefix, depth + 1, tag);
    if (kids.length) node.children = kids;
  }
  if (tag === 'dialog-trigger') {
    node.children = [{ tag: 'button', slot: 'Open dialog' }];
  }
  if (tag === 'button' && !node.slot) node.slot = 'Action';
  if (tag === 'dialog-content' && !(node.children ?? []).some((child) => child.tag === 'dialog-header' || child.tag === 'dialog-title')) {
    node.children = [
      {
        tag: 'dialog-header',
        children: [
          { tag: 'dialog-title', slot: 'Dialog title' },
          { tag: 'dialog-description', slot: 'Dialog description.' },
        ],
      },
      ...(node.children ?? []),
    ];
  }
  if (tag === 'command-group' && !(node.children ?? []).length) {
    node.children = [
      { tag: 'command-item', slot: 'Open overview' },
      { tag: 'command-item', slot: 'Open settings' },
    ];
  }
  if (tag === 'table-row') {
    const cell = parent === 'table-header' ? 'table-head' : 'table-cell';
    node.children = [
      { tag: cell, slot: cell === 'table-head' ? 'Name' : 'Ada Lovelace' },
      { tag: cell, slot: cell === 'table-head' ? 'Status' : 'Ready' },
    ];
  }
  return node;
}

function buildChildren(
  content: Record<string, ContentSpec> | undefined,
  elements: Map<string, ElementSpec>,
  prefix: string,
  depth: number,
  parent = '',
): PreviewExampleNode[] {
  const spec = content?.default;
  const tags = pickChildren(childTags(spec?.component, prefix), spec?.multiple, parent);
  if (!tags.length && spec?.required && !spec.component) return [];
  return tags.map((tag, index) => nodeFor(tag, elements, prefix, depth, index, parent));
}

export function defaultExamples(contract: ContractLike): PreviewExample[] {
  const prefix = prefixOf(contract.tag);
  const label = contract.component ?? 'Preview';
  const example: PreviewExample = { name: 'default' };
  const attrs = defaultAttrs(contract.props, label);
  if (!attrs.label && /aria-label/i.test(contract.accessibility?.accessibleNameSource ?? '')) attrs['aria-label'] = label;
  if (contract.tag?.endsWith('-progress') && attrs.value == null) attrs.value = 40;
  if (contract.tag?.endsWith('-progress') && !attrs.label) attrs.label = label;
  if (contract.tag?.endsWith('-button-group') && !attrs['aria-label']) attrs['aria-label'] = label;
  if (contract.tag?.endsWith('-radio-group') && !attrs['aria-label'] && !attrs.label) attrs['aria-label'] = label;
  if (contract.tag?.endsWith('-toggle-group') && !attrs['aria-label'] && !attrs.label) attrs['aria-label'] = label;
  if (Object.keys(attrs).length) example.attrs = attrs;
  const slotProp = Object.entries(contract.props ?? {}).find(([, spec]) => spec.type === 'slot');
  if (slotProp) example.slot = label;
  const elements = elementMap(contract, prefix);
  const children = buildChildren(contract.content, elements, prefix, 0);
  if (contract.tag?.endsWith('-native-select')) {
    if (!attrs.label) {
      example.attrs = { ...attrs, label };
    }
    example.children = [
      { tag: 'option', attrs: { value: 'one' }, slot: 'Option one' },
      { tag: 'option', attrs: { value: 'two' }, slot: 'Option two' },
    ];
  } else if (children.length) {
    example.children = children;
  }
  if (contract.tag?.endsWith('-dialog')) example.attrs = { ...(example.attrs ?? {}) };
  return [example];
}

export function contractHasExamples(contract: ContractLike): boolean {
  return Array.isArray(contract.examples) && contract.examples.length > 0;
}

export function fillContractExamples(contract: ContractLike): { contract: ContractLike; changed: boolean } {
  if (contractHasExamples(contract)) return { contract, changed: false };
  return { contract: { ...contract, examples: defaultExamples(contract) }, changed: true };
}

export function fillWorkspaceExamples(root: string, { dryRun = false, names = [] as string[] } = {}): { updated: string[]; skipped: string[] } {
  const dir = join(root, 'spec/components');
  const updated: string[] = [];
  const skipped: string[] = [];
  if (!existsSync(dir)) return { updated, skipped };
  for (const name of readdirSync(dir).sort()) {
    if (names.length && !names.includes(name)) continue;
    const file = join(dir, name, 'contract.json');
    if (!existsSync(file)) continue;
    const contract = parseJson<ContractLike>(readFileSync(file, 'utf8'));
    const next = fillContractExamples(contract);
    if (!next.changed) {
      skipped.push(`spec/components/${name}/contract.json`);
      continue;
    }
    updated.push(`spec/components/${name}/contract.json`);
    if (!dryRun) writeFileSync(file, JSON.stringify(next.contract, null, 2) + '\n');
  }
  return { updated, skipped };
}
