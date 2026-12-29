import { extname, posix } from 'node:path';
import { containedRealpath, MAX_ASSET_BYTES, readContainedBytes, readContainedFile } from './safe-fs.js';

const BUNDLE_EXT = new Set(['.js', '.mjs']);
const FONT_EXT = new Set(['.woff', '.woff2', '.ttf', '.otf']);
const FONT_MIME: Record<string, string> = {
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
};

export interface WorkspacePreviewAssets {
  prefix: string;
  bundle: string | null;
  tokens: string | null;
  fonts: string | null;
  built: boolean;
}

function exportTarget(value: unknown): string | null {
  if (typeof value === 'string' && value) return value.replace(/^\.\//, '');
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    const record = value as Record<string, unknown>;
    return exportTarget(record.import) ?? exportTarget(record.default) ?? exportTarget(record.module) ?? exportTarget(record.require);
  }
  return null;
}

function safeRel(rel: string): boolean {
  return Boolean(rel) && !rel.includes('..') && !rel.startsWith('/') && !rel.includes('\\') && !rel.includes('\0');
}

export function resolveWorkspaceBundle(root: string): string | null {
  const pkgText = readContainedFile(root, 'package.json');
  const candidates: string[] = [];
  if (pkgText) {
    try {
      const pkg = JSON.parse(pkgText) as { exports?: unknown; module?: unknown; main?: unknown };
      const exportsField = pkg.exports;
      if (typeof exportsField === 'string') candidates.push(exportsField.replace(/^\.\//, ''));
      else if (exportsField && typeof exportsField === 'object' && !Array.isArray(exportsField)) {
        const map = exportsField as Record<string, unknown>;
        const bundled = exportTarget(map['./bundle']);
        if (bundled) candidates.push(bundled);
      }
      if (typeof pkg.module === 'string') candidates.push(pkg.module.replace(/^\.\//, ''));
      if (typeof pkg.main === 'string') candidates.push(pkg.main.replace(/^\.\//, ''));
    } catch {
      candidates.length = 0;
    }
  }
  candidates.push('dist/sketchbook.js', 'dist/index.js');
  const seen = new Set<string>();
  for (const rel of candidates) {
    if (!safeRel(rel) || seen.has(rel)) continue;
    seen.add(rel);
    if (!BUNDLE_EXT.has(extname(rel))) continue;
    if (containedRealpath(root, rel)) return rel;
  }
  return null;
}

export function workspacePreviewAssets(root: string, prefix: string): WorkspacePreviewAssets {
  const bundle = resolveWorkspaceBundle(root);
  const tokens = containedRealpath(root, 'generated/css/tokens.css') ? '/workspace/tokens.css' : null;
  const fonts = containedRealpath(root, 'generated/css/fonts.css') ? '/workspace/fonts.css' : null;
  return {
    prefix,
    bundle: bundle ? '/workspace/bundle.js' : null,
    tokens,
    fonts,
    built: Boolean(bundle),
  };
}

export function readWorkspaceBundle(root: string): { body: Buffer; type: string } | null {
  const rel = resolveWorkspaceBundle(root);
  if (!rel) return null;
  const body = readContainedBytes(root, rel, MAX_ASSET_BYTES);
  if (!body) return null;
  return { body, type: 'text/javascript; charset=utf-8' };
}

export function readWorkspaceTokens(root: string): string | null {
  return readContainedFile(root, 'generated/css/tokens.css', MAX_ASSET_BYTES);
}

function stripCssComments(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

function unescapeCss(value: string): string {
  return value
    .replace(/\\([0-9a-fA-F]{1,6})\s?/g, (_, hex: string) => {
      const code = Number.parseInt(hex, 16);
      if (!code || code > 0x10FFFF) return '\uFFFD';
      return String.fromCodePoint(code);
    })
    .replace(/\\(.)/g, '$1');
}

function externalCssUrl(raw: string): boolean {
  const value = unescapeCss(raw.trim().replace(/^['"]|['"]$/g, ''));
  return /^(?:https?:|data:|\/\/)/i.test(value);
}

function localFontRel(fromCss: string, raw: string): string | null {
  const trimmed = unescapeCss(raw.trim().replace(/^['"]|['"]$/g, ''));
  if (!trimmed || externalCssUrl(trimmed) || trimmed.startsWith('/') || trimmed.includes('\\') || trimmed.includes('\0')) return null;
  const cleaned = trimmed.split('?')[0]?.split('#')[0] ?? '';
  if (!cleaned) return null;
  const base = fromCss.includes('/') ? fromCss.slice(0, fromCss.lastIndexOf('/')) : '';
  const joined = posix.normalize(base ? `${base}/${cleaned}` : cleaned);
  if (!joined || joined.startsWith('../') || joined === '..' || joined.startsWith('/') || joined.includes('\\')) return null;
  if (!FONT_EXT.has(extname(joined))) return null;
  return joined;
}

function rewriteFontUrl(root: string, raw: string): string {
  const rel = localFontRel('generated/css/fonts.css', raw);
  if (!rel || !containedRealpath(root, rel)) return 'url()';
  return `url("/workspace/font/${rel.split('/').map(encodeURIComponent).join('/')}")`;
}

function stripExternalImports(css: string): string {
  let out = '';
  let i = 0;
  const lower = css.toLowerCase();
  while (i < css.length) {
    const at = lower.indexOf('@import', i);
    if (at < 0) {
      out += css.slice(i);
      break;
    }
    out += css.slice(i, at);
    let j = at + 7;
    let quote = '';
    while (j < css.length) {
      const ch = css[j] ?? '';
      if (quote) {
        if (ch === '\\') {
          j += 2;
          continue;
        }
        if (ch === quote) quote = '';
      } else if (ch === '"' || ch === "'") quote = ch;
      else if (ch === ';') {
        j += 1;
        break;
      }
      j += 1;
    }
    const rule = css.slice(at, j);
    if (!/(?:https?:|data:|\/\/)/i.test(unescapeCss(rule))) out += rule;
    i = j;
  }
  return out;
}

function stripExternalImageSets(css: string): string {
  let out = '';
  let i = 0;
  const lower = css.toLowerCase();
  while (i < css.length) {
    const at = lower.indexOf('image-set(', i);
    if (at < 0) {
      out += css.slice(i);
      break;
    }
    out += css.slice(i, at);
    let depth = 0;
    let j = at + 9;
    for (; j < css.length; j += 1) {
      const ch = css[j];
      if (ch === '(') depth += 1;
      else if (ch === ')') {
        depth -= 1;
        if (depth === 0) {
          j += 1;
          break;
        }
      }
    }
    const inner = css.slice(at + 10, Math.max(at + 10, j - 1));
    const kept = inner.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)|(['"])([\s\S]*?)\3/gi, (piece, _q: string, urlRaw: string, _quote: string, quoted: string) => {
      const raw = urlRaw || quoted || '';
      return externalCssUrl(raw) ? '' : piece;
    });
    out += `image-set(${kept})`;
    i = j;
  }
  return out;
}

export function sanitizeWorkspaceFontsCss(root: string, css: string): string {
  const decoded = unescapeCss(stripCssComments(css));
  const stripped = stripExternalImports(decoded);
  const withoutImageSet = stripExternalImageSets(stripped);
  return withoutImageSet.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (_full, _quote: string, raw: string) => rewriteFontUrl(root, raw));
}

export function referencedWorkspaceFonts(root: string): Set<string> {
  const css = readContainedFile(root, 'generated/css/fonts.css', MAX_ASSET_BYTES);
  const found = new Set<string>();
  if (css == null) return found;
  const flat = unescapeCss(stripCssComments(css));
  for (const match of flat.matchAll(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi)) {
    const rel = localFontRel('generated/css/fonts.css', match[2] ?? '');
    if (rel) found.add(rel);
  }
  return found;
}

export function readWorkspaceFontsCss(root: string): string | null {
  const css = readContainedFile(root, 'generated/css/fonts.css', MAX_ASSET_BYTES);
  if (css == null) return null;
  return sanitizeWorkspaceFontsCss(root, css);
}

export function readWorkspaceFontFile(root: string, encodedPath: string): { body: Buffer; type: string } | null {
  let decoded: string;
  try {
    decoded = encodedPath.split('/').map((part) => decodeURIComponent(part)).join('/');
  } catch {
    return null;
  }
  if (!decoded || decoded.includes('\0') || decoded.includes('\\') || decoded.startsWith('/') || !FONT_EXT.has(extname(decoded))) return null;
  if (!referencedWorkspaceFonts(root).has(decoded)) return null;
  const body = readContainedBytes(root, decoded, MAX_ASSET_BYTES);
  if (!body) return null;
  return { body, type: FONT_MIME[extname(decoded)] ?? 'application/octet-stream' };
}
