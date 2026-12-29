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

export interface PreviewExampleContext {
  assets?: string[];
}

interface PropSpec {
  type?: string;
  default?: unknown;
  required?: boolean;
  attribute?: string;
  values?: unknown[];
  note?: string;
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

export interface ContractLike {
  component?: string;
  tag?: string;
  summary?: string;
  props?: Record<string, PropSpec>;
  content?: Record<string, ContentSpec>;
  elements?: ElementSpec[];
  examples?: PreviewExample[];
  accessibility?: { accessibleNameSource?: string };
}

const NATIVE = new Set(['option', 'optgroup', 'li', 'a', 'ul', 'ol', 'span', 'p', 'button']);
const SKIP_PART = /-(empty|ellipsis|badge|shortcut|close)$/;

function attrName(name: string, spec: PropSpec): string {
  if (spec.attribute && !spec.attribute.includes('=')) return spec.attribute;
  return name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
}

export function humanize(value: string): string {
  const spaced = value
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!spaced) return 'Preview';
  return spaced.charAt(0).toUpperCase() + spaced.slice(1).toLowerCase();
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
  return component.split(',').map((part) => localTag(part.trim(), prefix)).filter((tag) => tag && !tag.includes(' '));
}

function partLabel(tag: string): string {
  const bits = tag.split('-').filter(Boolean);
  return humanize((bits.length > 1 ? bits.slice(1) : bits).join(' '));
}

function sampleFor(tag: string, label: string, index: number): string {
  const role = tag.split('-').at(-1) ?? tag;
  if (role === 'separator') return '';
  if (role === 'title') return `${partLabel(tag.replace(/-title$/, ''))} title`;
  if (role === 'description') return 'A short description.';
  if (role === 'trigger') return `${partLabel(tag)} ${index + 1}`;
  if (role === 'content') return partLabel(tag);
  if (role === 'page') return partLabel(tag);
  if (role === 'previous') return 'Previous';
  if (role === 'next') return 'Next';
  if (role === 'link') return index === 0 ? 'Home' : `${partLabel(tag)} ${index + 1}`;
  if (role === 'item' || role === 'step' || role === 'row' || role === 'button') return partLabel(tag);
  if (role === 'text') return partLabel(tag);
  if (tag === 'button') return 'Action';
  if (tag === 'a' || tag === 'li') return 'Fix this field';
  const own = partLabel(tag);
  return own === 'Preview' ? label : own;
}

function noteAsset(note: string | undefined): string | null {
  const match = note?.match(/\b(?:pictogram|spot)\/[a-z0-9-]+/);
  return match?.[0] ?? null;
}

function displayText(value: string): string {
  return value === value.toLowerCase() ? humanize(value) : value;
}

function wantsHref(tag: string, spec: PropSpec): boolean {
  return Boolean(spec.required) || tag === 'a' || /-(?:link|previous|next)$/.test(tag);
}

function defaultAttrs(
  props: Record<string, PropSpec> | undefined,
  label: string,
  context: PreviewExampleContext,
  tag = '',
): Record<string, string | number | boolean> {
  const attrs: Record<string, string | number | boolean> = {};
  for (const [name, spec] of Object.entries(props ?? {})) {
    const attr = attrName(name, spec);
    if (name === 'href') {
      if (wantsHref(tag, spec)) attrs[attr] = '#preview';
      continue;
    }
    if (name === 'asset') {
      attrs[attr] = context.assets?.[0] ?? noteAsset(spec.note) ?? 'pictogram/document';
      continue;
    }
    if (spec.required || name === 'label' || name === 'name' || name === 'title' || name === 'heading') {
      if (spec.type === 'boolean') attrs[attr] = spec.default === true;
      else if (spec.type === 'number') attrs[attr] = typeof spec.default === 'number' ? spec.default : 40;
      else {
        const raw = typeof spec.default === 'string' && spec.default ? spec.default : label;
        attrs[attr] = name === 'label' || name === 'title' || name === 'heading' ? displayText(raw) : raw;
      }
    } else if ((spec.type === 'variant' || spec.type === 'text' || spec.type === 'number') && spec.default != null && spec.default !== '') {
      attrs[attr] = spec.default as string | number | boolean;
    }
  }
  if (props?.label && (attrs.label == null || attrs.label === '')) attrs.label = displayText(label);
  else if (typeof attrs.label === 'string') attrs.label = displayText(attrs.label);
  return attrs;
}

function elementMap(contract: ContractLike, prefix: string): Map<string, ElementSpec> {
  const map = new Map<string, ElementSpec>();
  for (const element of contract.elements ?? []) {
    if (!element.tag) continue;
    map.set(localTag(element.tag, prefix), element);
  }
  return map;
}

function nestedTags(elements: Map<string, ElementSpec>, prefix: string): Set<string> {
  const nested = new Set<string>();
  for (const element of elements.values()) {
    for (const spec of Object.values(element.content ?? {})) {
      for (const tag of childTags(spec.component, prefix)) nested.add(tag);
    }
  }
  return nested;
}

function tagsFromNotes(notes: string | undefined, elements: Map<string, ElementSpec>, prefix: string): string[] {
  if (!notes) return [];
  return [...elements.keys()].filter((tag) => notes.includes(`${prefix}-${tag}`));
}

function pickChildren(
  spec: ContentSpec | undefined,
  elements: Map<string, ElementSpec>,
  prefix: string,
  root: boolean,
  _parent = '',
  ancestors: Set<string> = new Set(),
): string[] {
  const listed = childTags(spec?.component, prefix);
  const notes = spec?.notes ?? '';
  if (!listed.length && /any content|text only|text or|title text|description text|link text|page title|label text|error text|^text\.?$/i.test(notes)) return [];
  const noted = tagsFromNotes(spec?.notes, elements, prefix);
  const source = listed.length ? listed : noted;
  if (source.length) {
    const usable = source.filter((tag) => !SKIP_PART.test(`-${tag}`) || source.length === 1);
    let chosen = usable.length ? usable : source;
    if (chosen.includes('breadcrumb-item') || chosen.some((tag) => tag.endsWith('breadcrumb-item'))) {
      const item = chosen.find((tag) => tag.endsWith('breadcrumb-item')) ?? 'breadcrumb-item';
      const separator = [...elements.keys()].find((tag) => tag.endsWith('breadcrumb-separator'));
      chosen = separator ? [item, separator, item] : [item, item];
    }
    const inBody = [...ancestors].some((tag) => tag.endsWith('table-body'));
    if (chosen.some((tag) => tag.endsWith('table-head') || tag.endsWith('table-cell'))) {
      const cell = chosen.find((tag) => inBody ? tag.endsWith('table-cell') : tag.endsWith('table-head')) ?? chosen[0]!;
      chosen = [cell, cell];
    }
    if (spec?.multiple && chosen.length === 1 && /two or more|items only|one or more/i.test(spec.notes ?? '')) return [chosen[0]!, chosen[0]!];
    if (spec?.multiple) return chosen;
    return chosen.slice(0, 1);
  }
  if (!root) return [];
  const nested = nestedTags(elements, prefix);
  const family = [...elements.keys()].filter((tag) => !nested.has(tag) && (!SKIP_PART.test(`-${tag}`) || elements.size === 1));
  if (family.length) return spec?.multiple === false ? family.slice(0, 1) : family;
  return [];
}

function nativeChildren(spec: ContentSpec | undefined, label: string): PreviewExampleNode[] {
  const notes = spec?.notes ?? '';
  if (/<li[\s>]/i.test(notes)) {
    return [{
      tag: 'li',
      children: [{ tag: 'a', attrs: { href: '#preview-field' }, slot: 'Fix this field' }],
    }];
  }
  if (/<option[\s>]/i.test(notes)) {
    return [
      { tag: 'option', attrs: { value: 'one' }, slot: 'Option one' },
      { tag: 'option', attrs: { value: 'two' }, slot: 'Option two' },
    ];
  }
  if (spec?.required || spec) return [];
  return label ? [] : [];
}

function nodeFor(
  tag: string,
  elements: Map<string, ElementSpec>,
  prefix: string,
  depth: number,
  index: number,
  label: string,
  context: PreviewExampleContext,
  ancestors: Set<string> = new Set(),
): PreviewExampleNode {
  if (ancestors.has(tag)) return { tag, slot: sampleFor(tag, label, index) };
  const nextAncestors = new Set(ancestors);
  nextAncestors.add(tag);
  const element = elements.get(tag);
  const ownLabel = humanize(tag.split('-').at(-1) ?? tag);
  const node: PreviewExampleNode = { tag };
  const attrs = defaultAttrs(element?.props, sampleFor(tag, label, index), context, tag);
  if (element?.props?.value) attrs.value = `item-${index + 1}`;
  if (element?.props?.question) attrs.question = `Question ${index + 1}`;
  if (Object.keys(attrs).length) node.attrs = attrs;
  const content = element?.content?.default;
  const kids = depth < 6 ? buildChildren(content, elements, prefix, depth + 1, label, context, false, nextAncestors) : [];
  if (kids.length) node.children = kids;
  else if (content && !content.component) {
    const sample = sampleFor(tag, label, index);
    if (sample) node.slot = sample;
  } else if (!kids.length && !content) {
    const sample = sampleFor(tag, ownLabel, index);
    if (sample) node.slot = sample;
  }
  const wantsButton = childTags(content?.component, prefix).includes('button');
  if (tag.endsWith('-trigger') && wantsButton && !(node.children ?? []).some((child) => child.tag === 'button')) {
    node.children = [{ tag: 'button', slot: 'Open' }];
    delete node.slot;
  } else if (tag.endsWith('-trigger') && !wantsButton) {
    node.slot = sampleFor(tag, label, index);
    delete node.children;
  }
  if (tag.endsWith('dialog-content') && !(node.children ?? []).some((child) => child.tag.endsWith('dialog-title') || child.tag.endsWith('dialog-header'))) {
    node.children = [
      { tag: 'dialog-header', children: [
        { tag: 'dialog-title', slot: 'Dialog title' },
        { tag: 'dialog-description', slot: 'Dialog description.' },
      ] },
      ...(node.children ?? []),
    ];
    delete node.slot;
  }
  if (tag.endsWith('command-item')) {
    node.slot = index === 0 ? 'Open overview' : 'Open settings';
    delete node.children;
  }
  if (tag.endsWith('pagination-item') && !(node.children ?? []).length) {
    node.children = [{ tag: 'pagination-link', attrs: { href: '#preview' }, slot: String(index + 1) }];
    delete node.slot;
  }
  if ((tag.endsWith('-content') || tag === 'field-content') && /control/i.test(element?.content?.default?.notes ?? '') && !(node.children ?? []).some((child) => child.tag.endsWith('input'))) {
    node.children = [...(node.children ?? []), { tag: 'input', attrs: { label: 'Email' }, slot: undefined }];
  }
  return node;
}

function buildChildren(
  spec: ContentSpec | undefined,
  elements: Map<string, ElementSpec>,
  prefix: string,
  depth: number,
  label: string,
  context: PreviewExampleContext,
  root: boolean,
  ancestors: Set<string> = new Set(),
): PreviewExampleNode[] {
  const parent = [...ancestors].at(-1) ?? '';
  const tags = pickChildren(spec, elements, prefix, root, parent, ancestors).filter((tag) => !ancestors.has(tag));
  if (tags.length) {
    const counts = new Map<string, number>();
    return tags.map((tag) => {
      const index = counts.get(tag) ?? 0;
      counts.set(tag, index + 1);
      return nodeFor(tag, elements, prefix, depth, index, label, context, ancestors);
    });
  }
  return nativeChildren(spec, label);
}

function pairSharedValues(nodes: PreviewExampleNode[]): void {
  const valued: PreviewExampleNode[] = [];
  const walk = (node: PreviewExampleNode) => {
    if (node.attrs?.value != null) valued.push(node);
    for (const child of node.children ?? []) walk(child);
  };
  for (const node of nodes) walk(node);
  const groups = new Map<string, PreviewExampleNode[]>();
  for (const node of valued) {
    const key = String(node.tag).replace(/-(trigger|content|item|step|link|page)$/, '');
    const list = groups.get(key) ?? [];
    list.push(node);
    groups.set(key, list);
  }
  for (const list of groups.values()) {
    const byTag = new Map<string, PreviewExampleNode[]>();
    for (const node of list) {
      const bucket = byTag.get(node.tag) ?? [];
      bucket.push(node);
      byTag.set(node.tag, bucket);
    }
    if (byTag.size < 2) continue;
    const size = Math.max(...[...byTag.values()].map((items) => items.length));
    for (let i = 0; i < size; i += 1) {
      for (const items of byTag.values()) {
        const node = items[i];
        if (node?.attrs) node.attrs.value = `item-${i + 1}`;
      }
    }
  }
}

export function defaultExamples(contract: ContractLike, context: PreviewExampleContext = {}): PreviewExample[] {
  const prefix = prefixOf(contract.tag);
  const label = humanize(contract.component ?? localTag(contract.tag ?? 'preview', prefix));
  const example: PreviewExample = { name: 'default' };
  const attrs = defaultAttrs(contract.props, label, context, localTag(contract.tag ?? '', prefix));
  if (!attrs.label && /aria-label/i.test(contract.accessibility?.accessibleNameSource ?? '')) attrs['aria-label'] = label;
  if (contract.props?.value && attrs.value == null && contract.props.value.type === 'number') attrs.value = 40;
  if (Object.keys(attrs).length) example.attrs = attrs;
  const slotProp = Object.entries(contract.props ?? {}).find(([, spec]) => spec.type === 'slot');
  const elements = elementMap(contract, prefix);
  const children = buildChildren(contract.content?.default, elements, prefix, 0, label, context, true);
  if (/one control/i.test(contract.content?.default?.notes ?? '') && !children.some((child) => child.tag === 'input' || child.tag.endsWith('-input'))) {
    children.push({ tag: 'input', attrs: { label: 'Email' } });
  }
  const wantsOptions = /<option[\s>]/i.test(`${contract.summary ?? ''} ${contract.content?.default?.notes ?? ''}`)
    || /native-select$/.test(contract.tag ?? '');
  if (wantsOptions && !children.length) {
    example.children = [
      { tag: 'option', attrs: { value: 'one' }, slot: 'Option one' },
      { tag: 'option', attrs: { value: 'two' }, slot: 'Option two' },
    ];
  }
  if (children.length) {
    pairSharedValues(children);
    const panels = children.filter((child) => child.tag.endsWith('-content') && child.attrs?.value != null);
    const triggers: PreviewExampleNode[] = [];
    const walk = (node: PreviewExampleNode) => {
      if (node.tag.endsWith('-trigger') && node.attrs?.value != null) triggers.push(node);
      for (const child of node.children ?? []) walk(child);
    };
    for (const child of children) walk(child);
    panels.forEach((panel, index) => {
      const trigger = triggers[index];
      if (trigger?.attrs?.value != null && panel.attrs) panel.attrs.value = trigger.attrs.value;
    });
    example.children = children;
  } else if (slotProp || contract.content?.default) {
    example.slot = label;
  }
  return [example];
}

export function contractHasExamples(contract: ContractLike): boolean {
  return Array.isArray(contract.examples) && contract.examples.length > 0;
}

export function fillContractExamples(contract: ContractLike, context: PreviewExampleContext = {}): { contract: ContractLike; changed: boolean } {
  if (contractHasExamples(contract)) return { contract, changed: false };
  return { contract: { ...contract, examples: defaultExamples(contract, context) }, changed: true };
}
