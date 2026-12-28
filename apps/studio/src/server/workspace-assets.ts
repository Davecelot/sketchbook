import { extname } from 'node:path';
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

function localFontRel(fromCss: string, raw: string): string | null {
  const trimmed = raw.trim().replace(/^['"]|['"]$/g, '');
  if (!trimmed || /^(?:https?:|data:|\/\/)/i.test(trimmed)) return null;
  const cleaned = trimmed.split('?')[0]?.split('#')[0] ?? '';
  if (!cleaned || cleaned.includes('..') || cleaned.startsWith('/') || cleaned.includes('\\')) return null;
  const base = fromCss.includes('/') ? fromCss.slice(0, fromCss.lastIndexOf('/')) : '';
  const joined = base ? `${base}/${cleaned}` : cleaned;
  const parts: string[] = [];
  for (const part of joined.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') return null;
    parts.push(part);
  }
  const rel = parts.join('/');
  if (!safeRel(rel) || !FONT_EXT.has(extname(rel))) return null;
  return rel;
}

export function sanitizeWorkspaceFontsCss(root: string, css: string): string {
  const withoutCdn = css
    .replace(/@import\s+url\(\s*(['"])\s*https?:[\s\S]*?\1\s*\)\s*;?/gi, '')
    .replace(/@import\s+(['"])\s*https?:[\s\S]*?\1\s*;?/gi, '')
    .replace(/@import\s+url\(\s*(['"])\s*\/\/[\s\S]*?\1\s*\)\s*;?/gi, '')
    .replace(/@import\s+(['"])\s*\/\/[\s\S]*?\1\s*;?/gi, '');
  return withoutCdn.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (full, _quote: string, raw: string) => {
    const rel = localFontRel('generated/css/fonts.css', raw);
    if (!rel || !containedRealpath(root, rel)) return 'url()';
    return `url("/workspace/font/${rel.split('/').map(encodeURIComponent).join('/')}")`;
  });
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
  if (!safeRel(decoded) || !FONT_EXT.has(extname(decoded))) return null;
  const body = readContainedBytes(root, decoded, MAX_ASSET_BYTES);
  if (!body) return null;
  return { body, type: FONT_MIME[extname(decoded)] ?? 'application/octet-stream' };
}
