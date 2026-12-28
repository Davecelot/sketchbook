export type MdInline =
  | { type: 'text'; value: string }
  | { type: 'code'; value: string }
  | { type: 'strong'; children: MdInline[] }
  | { type: 'em'; children: MdInline[] }
  | { type: 'link'; href: string; children: MdInline[] };

export type MdBlock =
  | { type: 'heading'; level: 1 | 2 | 3 | 4; children: MdInline[] }
  | { type: 'paragraph'; children: MdInline[] }
  | { type: 'code'; value: string }
  | { type: 'list'; ordered: boolean; items: MdInline[][] }
  | { type: 'quote'; children: MdInline[] };

const SAFE_HREF = /^(https?:\/\/[^\s]+|\/[^\s]*|[A-Za-z0-9._~:/?#[\]@!$&'()*+,;=%-]+)$/;

export function safeMarkdownHref(href: string): string | null {
  const trimmed = href.trim();
  if (!trimmed || trimmed.startsWith('//')) return null;
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('javascript:') || lower.startsWith('data:') || lower.startsWith('vbscript:')) return null;
  if (trimmed.includes('\\') || trimmed.includes('\0')) return null;
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed) && !/^https?:\/\//i.test(trimmed)) return null;
  return SAFE_HREF.test(trimmed) ? trimmed : null;
}

function parseInline(text: string): MdInline[] {
  const out: MdInline[] = [];
  let i = 0;
  const pushText = (value: string) => {
    if (!value) return;
    const last = out.at(-1);
    if (last?.type === 'text') last.value += value;
    else out.push({ type: 'text', value });
  };
  while (i < text.length) {
    if (text[i] === '`') {
      const end = text.indexOf('`', i + 1);
      if (end > i) {
        out.push({ type: 'code', value: text.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }
    if (text.startsWith('**', i)) {
      const end = text.indexOf('**', i + 2);
      if (end > i + 2) {
        out.push({ type: 'strong', children: parseInline(text.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }
    if (text[i] === '*' && text[i + 1] !== '*') {
      const end = text.indexOf('*', i + 1);
      if (end > i + 1) {
        out.push({ type: 'em', children: parseInline(text.slice(i + 1, end)) });
        i = end + 1;
        continue;
      }
    }
    if (text[i] === '[') {
      const close = text.indexOf(']', i + 1);
      if (close > i && text[close + 1] === '(') {
        const hrefEnd = text.indexOf(')', close + 2);
        if (hrefEnd > close) {
          const label = text.slice(i + 1, close);
          const href = safeMarkdownHref(text.slice(close + 2, hrefEnd));
          if (href) out.push({ type: 'link', href, children: parseInline(label) });
          else pushText(label);
          i = hrefEnd + 1;
          continue;
        }
      }
    }
    pushText(text[i] ?? '');
    i += 1;
  }
  return out.length ? out : [{ type: 'text', value: '' }];
}

function fenceOpen(line: string): boolean {
  return /^(`{3,}|~{3,})/.test(line.trim());
}

export function parseMarkdown(text: string): MdBlock[] {
  const lines = text.replaceAll('\r\n', '\n').split('\n');
  const blocks: MdBlock[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i] ?? '';
    if (!line.trim()) {
      i += 1;
      continue;
    }
    if (fenceOpen(line)) {
      const marker = line.trim()[0] === '~' ? '~' : '`';
      const fence = (line.trim().match(marker === '`' ? /^`+/ : /^~+/) ?? ['```'])[0];
      const body: string[] = [];
      i += 1;
      while (i < lines.length && !(lines[i] ?? '').trim().startsWith(fence)) {
        body.push(lines[i] ?? '');
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: 'code', value: body.join('\n') });
      continue;
    }
    const heading = /^(#{1,4})\s+(.+)$/.exec(line);
    if (heading) {
      blocks.push({ type: 'heading', level: heading[1]!.length as 1 | 2 | 3 | 4, children: parseInline(heading[2] ?? '') });
      i += 1;
      continue;
    }
    if (/^\s*>\s?/.test(line)) {
      const quoted: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i] ?? '')) {
        quoted.push((lines[i] ?? '').replace(/^\s*>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'quote', children: parseInline(quoted.join(' ')) });
      continue;
    }
    const unordered = /^\s*[-*+]\s+(.+)$/.exec(line);
    const ordered = /^\s*\d+[.)]\s+(.+)$/.exec(line);
    if (unordered || ordered) {
      const items: MdInline[][] = [];
      const isOrdered = Boolean(ordered);
      while (i < lines.length) {
        const current = lines[i] ?? '';
        const match = isOrdered ? /^\s*\d+[.)]\s+(.+)$/.exec(current) : /^\s*[-*+]\s+(.+)$/.exec(current);
        if (!match) break;
        items.push(parseInline(match[1] ?? ''));
        i += 1;
      }
      blocks.push({ type: 'list', ordered: isOrdered, items });
      continue;
    }
    const para: string[] = [line];
    i += 1;
    while (i < lines.length) {
      const next = lines[i] ?? '';
      if (!next.trim() || fenceOpen(next) || /^(#{1,4})\s+/.test(next) || /^\s*[-*+]\s+/.test(next) || /^\s*\d+[.)]\s+/.test(next) || /^\s*>\s?/.test(next)) break;
      para.push(next);
      i += 1;
    }
    blocks.push({ type: 'paragraph', children: parseInline(para.join(' ')) });
  }
  return blocks;
}
