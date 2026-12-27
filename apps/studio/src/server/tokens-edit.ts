import { relative } from 'node:path';
import { canonicalRoot } from '../../../../harness/plugin-core/paths.mjs';
import { buildTokenGraph } from './token-graph.js';
import { containedRealpath, readContainedFile, writeContainedFile } from './safe-fs.js';
import { isStudioReadablePath, walkTokenFiles } from './workspace.js';

const TOKEN_WRITE = /^spec\/tokens\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+\.tokens\.json$/;

export function isTokenWritablePath(rel: string): boolean {
  if (!rel || rel.includes('..') || rel.startsWith('/') || rel.includes('\\') || rel.includes('\0')) return false;
  return TOKEN_WRITE.test(rel);
}

function parseTokenJson(text: string): unknown {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    throw Object.assign(new Error('Token file must be valid JSON.'), { status: 400 });
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw Object.assign(new Error('Token file must be a JSON object.'), { status: 400 });
  }
  return parsed;
}

function workspacePrefix(root: string): string {
  const text = readContainedFile(root, 'harness.config.json');
  if (!text) return 'sb';
  try {
    const parsed = JSON.parse(text) as { prefix?: unknown };
    return typeof parsed.prefix === 'string' && parsed.prefix ? parsed.prefix : 'sb';
  } catch {
    return 'sb';
  }
}

export function previewTokenWrite(root: string, path: string, text: string): { path: string; before: string; after: string } {
  if (!isTokenWritablePath(path) || !isStudioReadablePath(path)) {
    throw Object.assign(new Error('Token path is not writable.'), { status: 400 });
  }
  parseTokenJson(text);
  const before = readContainedFile(root, path);
  if (before == null) throw Object.assign(new Error('Token file is not available.'), { status: 404 });
  const realRoot = canonicalRoot(root);
  const physical = containedRealpath(realRoot, path);
  if (!physical) throw Object.assign(new Error('Token file is not available.'), { status: 404 });
  const resolvedRel = relative(realRoot, physical).replaceAll('\\', '/');
  if (!isTokenWritablePath(resolvedRel)) throw Object.assign(new Error('Token path is not writable.'), { status: 400 });
  return { path, before, after: `${JSON.stringify(parseTokenJson(text), null, 2)}\n` };
}

export function saveTokenWrite(root: string, path: string, text: string, confirm: unknown): { path: string; text: string } {
  if (confirm !== true) throw Object.assign(new Error('Save needs explicit confirmation.'), { status: 400 });
  const preview = previewTokenWrite(root, path, text);
  if (!writeContainedFile(root, path, preview.after)) {
    throw Object.assign(new Error('Token file could not be written.'), { status: 400 });
  }
  return { path, text: preview.after };
}

export function exportTokens(root: string, format: string): { format: string; filename: string; body: string; mime: string } {
  if (format === 'json') {
    const files: Record<string, unknown> = {};
    for (const rel of walkTokenFiles(root)) {
      const text = readContainedFile(root, rel);
      if (!text) continue;
      try {
        files[rel] = JSON.parse(text) as unknown;
      } catch {
        files[rel] = text;
      }
    }
    return { format, filename: 'sketchbook-tokens.json', body: `${JSON.stringify(files, null, 2)}\n`, mime: 'application/json; charset=utf-8' };
  }
  if (format === 'css') {
    const prefix = workspacePrefix(root);
    const graph = buildTokenGraph(root);
    const lines = [':root {'];
    for (const node of graph.nodes) {
      if (node.tier === 'component' || node.id.startsWith('usage:')) continue;
      const value = node.resolved.light ?? node.resolved.dark;
      if (!value) continue;
      lines.push(`  --${prefix}-${node.id.replaceAll('.', '-')}: ${value};`);
    }
    lines.push('}', '', '[data-theme="dark"] {');
    for (const node of graph.nodes) {
      if (node.tier === 'component' || node.id.startsWith('usage:')) continue;
      const value = node.resolved.dark;
      if (!value || value === node.resolved.light) continue;
      lines.push(`  --${prefix}-${node.id.replaceAll('.', '-')}: ${value};`);
    }
    lines.push('}', '');
    return { format, filename: 'sketchbook-tokens.css', body: lines.join('\n'), mime: 'text/css; charset=utf-8' };
  }
  throw Object.assign(new Error('Export format must be json or css.'), { status: 400 });
}
