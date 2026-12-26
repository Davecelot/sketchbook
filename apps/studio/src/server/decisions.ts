import { createHash } from 'node:crypto';
import { lstatSync } from 'node:fs';
import { canonicalRoot } from '../../../../harness/plugin-core/paths.mjs';
import type { DecisionFileLink, DecisionFindingLink, DecisionRecord } from '../shared/decisions.js';
import { containedRealpath, lineOf, readContainedFile, walkContainedFiles } from './safe-fs.js';
import type { Finding } from './workspace.js';

const HEADING = /^### (SB-\d{4}) · (\d{4}-\d{2}-\d{2}) · (.+)$/;
const PATH_IN_TEXT = /`((?:spec|src|playwright|harness|docs|generated|apps)\/[A-Za-z0-9_./-]+)`|(?:^|[\s(])((?:spec|src|playwright|harness|docs|generated|apps)\/[A-Za-z0-9_./-]+\.[A-Za-z0-9]+)/g;
const MAX_MENTION_FILES = 24;
const MAX_SCAN_FILES = 1800;
const SCAN_ROOTS = ['spec/components', 'playwright/tests', 'src', 'harness/test', 'docs'];

interface RegistryComponent {
  name: string;
  path: string;
  tag: string;
}

interface DecisionCache {
  root: string;
  signature: string;
  records: DecisionRecord[];
}

let cache: DecisionCache | null = null;

function loadRegistry(root: string): RegistryComponent[] {
  const text = readContainedFile(root, 'spec/registry.json');
  if (!text) return [];
  try {
    const parsed = JSON.parse(text) as { components?: RegistryComponent[] };
    return parsed.components ?? [];
  } catch {
    return [];
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function boundedToken(hay: string, token: string): boolean {
  if (!token) return false;
  return new RegExp(`${escapeRegExp(token)}(?![\\w-])`).test(hay);
}

function wordMatch(hay: string, needle: string): boolean {
  if (!needle) return false;
  return new RegExp(`(?:^|[^A-Za-z0-9_-])${escapeRegExp(needle)}(?:$|[^A-Za-z0-9_-])`, 'i').test(hay);
}

function explicitComponentMatch(entry: { title: string; body: string }, component: RegistryComponent, slug: string, mentionedInSpec: boolean): boolean {
  if (mentionedInSpec) return true;
  const body = entry.body;
  if (boundedToken(body, `sb-${slug}`) || boundedToken(body, `spec/components/${slug}`)) return true;
  const ticks = [...body.matchAll(/`([^`]+)`/g)].map((match) => match[1] ?? '');
  if (ticks.some((tick) => tick === component.name || tick === slug || tick === component.tag || tick === `sb-${slug}`)) return true;
  return new RegExp(`^Migrate\\s+${escapeRegExp(component.name)}\\b`, 'i').test(entry.title);
}

function fenceMarker(trimmed: string): { ch: '`' | '~'; len: number } | null {
  const ticks = trimmed.match(/^(`{3,})(.*)$/);
  if (ticks) {
    const run = ticks[1];
    if (!run) return null;
    const info = ticks[2] ?? '';
    if (info.includes('`')) return null;
    return { ch: '`', len: run.length };
  }
  const tildes = trimmed.match(/^(~{3,})(.*)$/);
  if (tildes) {
    const run = tildes[1];
    if (!run) return null;
    const info = tildes[2] ?? '';
    if (info.includes('~')) return null;
    return { ch: '~', len: run.length };
  }
  return null;
}

function fenceClose(trimmed: string, ch: '`' | '~', minLen: number): boolean {
  if (ch === '`') {
    const match = trimmed.match(/^(`+)(\s*)$/);
    const run = match?.[1];
    return Boolean(run && run.length >= minLen);
  }
  const match = trimmed.match(/^(~+)(\s*)$/);
  const run = match?.[1];
  return Boolean(run && run.length >= minLen);
}

function fenceMask(lines: string[]): boolean[] {
  const inside: boolean[] = [];
  let active: { ch: '`' | '~'; len: number } | null = null;
  for (const line of lines) {
    const trimmed = line.trim();
    if (!active) {
      const open = fenceMarker(trimmed);
      if (open) {
        inside.push(true);
        active = open;
        continue;
      }
      inside.push(false);
      continue;
    }
    if (fenceClose(trimmed, active.ch, active.len)) {
      inside.push(true);
      active = null;
      continue;
    }
    inside.push(true);
  }
  return inside;
}

export function decisionFieldValue(body: string, label: string): string {
  const lines = body.split('\n');
  const fenced = fenceMask(lines);
  const start = lines.findIndex((line, index) => !fenced[index] && line.startsWith(`**${label}:**`));
  if (start < 0) return '';
  const collected = [(lines[start] ?? '').slice(`**${label}:**`.length).trim()];
  for (let i = start + 1; i < lines.length; i += 1) {
    const line = lines[i] ?? '';
    if (!fenced[i] && (/^\*\*[A-Za-z]/.test(line) || /^#{1,3} /.test(line))) break;
    collected.push(line);
  }
  return collected.join('\n').trim();
}

function parseEntries(text: string): Array<Omit<DecisionRecord, 'components' | 'files' | 'findings'>> {
  const lines = text.split('\n');
  const fenced = fenceMask(lines);
  const starts: Array<{ index: number; id: string; date: string; title: string; heading: string }> = [];
  for (let i = 0; i < lines.length; i += 1) {
    if (fenced[i]) continue;
    const match = HEADING.exec(lines[i] ?? '');
    if (!match) continue;
    starts.push({ index: i, id: match[1] ?? '', date: match[2] ?? '', title: match[3] ?? '', heading: lines[i] ?? '' });
  }
  return starts.map((start, order) => {
    const next = starts[order + 1]?.index ?? lines.length;
    let end = next;
    for (let i = start.index + 1; i < next; i += 1) {
      if (!fenced[i] && /^#{1,2} /.test(lines[i] ?? '')) {
        end = i;
        break;
      }
    }
    const body = lines.slice(start.index, end).join('\n').trim();
    const status = /^\*\*Status:\*\*\s*(.+)$/m.exec(body)?.[1]?.trim() ?? '';
    const decision = decisionFieldValue(body, 'Decision');
    const why = decisionFieldValue(body, 'Why');
    const rationale = [decision, why].filter(Boolean).join('\n\n') || body;
    return {
      id: start.id,
      date: start.date,
      title: start.title,
      status,
      heading: start.heading.replace(/^###\s*/, ''),
      source: 'spec/decisions/DECISIONS.md',
      line: start.index + 1,
      rationale,
      body,
    };
  });
}

function existingPath(root: string, rel: string): string | null {
  const cleaned = rel.replace(/[),.;:]+$/, '');
  if (cleaned.includes('..') || cleaned.startsWith('/') || cleaned.includes('\\')) return null;
  const physical = containedRealpath(root, cleaned);
  if (!physical) return null;
  try {
    const stat = lstatSync(physical);
    if (!stat.isFile() || stat.nlink > 1) return null;
  } catch {
    return null;
  }
  return cleaned;
}

function scanMentions(root: string, ids: Set<string>): Map<string, string[]> {
  const hits = new Map<string, string[]>();
  for (const id of ids) hits.set(id, []);
  let scanned = 0;
  for (const start of SCAN_ROOTS) {
    const files = walkContainedFiles(root, start, {
      maxFiles: MAX_SCAN_FILES,
      extensions: ['.json', '.md', '.ts', '.mjs', '.mts', '.txt', '.css'],
    });
    for (const rel of files) {
      if (scanned >= MAX_SCAN_FILES) break;
      if (rel === 'spec/decisions/DECISIONS.md') continue;
      scanned += 1;
      const text = readContainedFile(root, rel);
      if (!text) continue;
      for (const id of ids) {
        if (!text.includes(id)) continue;
        const list = hits.get(id) ?? [];
        if (list.length < MAX_MENTION_FILES) list.push(rel);
        hits.set(id, list);
      }
    }
  }
  return hits;
}

function matchFindings(entry: DecisionRecord, findings: Finding[]): DecisionFindingLink[] {
  const ids = [entry.id, ...entry.files.map((item) => item.path)];
  const names = [...entry.components.map((item) => item.slug), ...entry.components.map((item) => item.name)];
  return findings
    .filter((finding) => {
      const hay = `${finding.check} ${finding.file ?? ''} ${finding.message} ${finding.token ?? ''}`;
      if (ids.some((needle) => needle && hay.toLowerCase().includes(needle.toLowerCase()))) return true;
      return names.some((needle) => wordMatch(hay, needle) || (finding.file ? boundedToken(finding.file, needle) : false));
    })
    .slice(0, 20)
    .map((finding) => ({
      check: finding.check,
      file: finding.file,
      message: finding.message,
      severity: finding.severity,
      label: 'Live from last check' as const,
    }));
}

function stamp(root: string, rel: string): string {
  const physical = containedRealpath(root, rel);
  if (!physical) return `${rel}:missing`;
  try {
    const stat = lstatSync(physical);
    return `${rel}:${stat.mtimeMs}:${stat.ctimeMs}:${stat.size}:${stat.ino}:${stat.nlink}`;
  } catch {
    return `${rel}:missing`;
  }
}

function decisionsSignature(root: string, lastCheck: { errors: Finding[]; warnings: Finding[] }): string {
  const decisionsText = readContainedFile(root, 'spec/decisions/DECISIONS.md', 2_097_152) ?? '';
  const parts = [
    stamp(root, 'spec/decisions/DECISIONS.md'),
    createHash('sha256').update(decisionsText).digest('hex'),
    stamp(root, 'spec/registry.json'),
  ];
  for (const start of SCAN_ROOTS) {
    const files = walkContainedFiles(root, start, {
      maxFiles: MAX_SCAN_FILES,
      extensions: ['.json', '.md', '.ts', '.mjs', '.mts', '.txt', '.css'],
    });
    parts.push(`${start}:${files.length}`);
    for (const rel of files) parts.push(stamp(root, rel));
  }
  const registry = loadRegistry(root);
  for (const component of registry) {
    const files = walkContainedFiles(root, component.path, { extensions: ['.json', '.md'], maxFiles: 40 });
    parts.push(`${component.path}:${files.length}`);
    for (const rel of files) parts.push(stamp(root, rel));
  }
  parts.push(
    JSON.stringify({
      errors: lastCheck.errors.map((item) => [item.check, item.file, item.message, item.token ?? '']),
      warnings: lastCheck.warnings.map((item) => [item.check, item.file, item.message, item.token ?? '']),
    }),
  );
  return parts.join('|');
}

function buildDecisions(root: string, lastCheck: { errors: Finding[]; warnings: Finding[] }): DecisionRecord[] {
  const text = readContainedFile(root, 'spec/decisions/DECISIONS.md', 2_097_152);
  if (!text) return [];
  const parsed = parseEntries(text);
  parsed.sort((a, b) => b.id.localeCompare(a.id) || b.date.localeCompare(a.date) || b.line - a.line);
  const registry = loadRegistry(root);
  const mentions = scanMentions(root, new Set(parsed.map((item) => item.id)));
  const findings = [...lastCheck.errors, ...lastCheck.warnings];

  const componentFiles = new Map<string, string>();
  for (const component of registry) {
    const slug = component.path.split('/').pop() ?? component.name.toLowerCase();
    const files = walkContainedFiles(root, component.path, { extensions: ['.json', '.md'], maxFiles: 40 });
    componentFiles.set(slug, files.map((rel) => readContainedFile(root, rel) ?? '').join('\n'));
  }

  return parsed.map((entry) => {
    const components = registry
      .filter((component) => {
        const slug = component.path.split('/').pop() ?? '';
        const blob = componentFiles.get(slug) ?? '';
        return explicitComponentMatch(entry, component, slug, blob.includes(entry.id));
      })
      .map((component) => ({ name: component.name, slug: component.path.split('/').pop() ?? component.name }));

    const files: DecisionFileLink[] = [];
    const seen = new Set<string>();
    for (const match of entry.body.matchAll(PATH_IN_TEXT)) {
      const rel = match[1] ?? match[2] ?? '';
      const safe = existingPath(root, rel);
      if (!safe || seen.has(safe)) continue;
      seen.add(safe);
      files.push({ path: safe, reason: 'Referenced in decision' });
    }
    for (const rel of mentions.get(entry.id) ?? []) {
      if (seen.has(rel) || rel === 'spec/decisions/DECISIONS.md') continue;
      seen.add(rel);
      files.push({ path: rel, reason: `Mentions ${entry.id}` });
    }
    files.sort((a, b) => a.path.localeCompare(b.path) || a.reason.localeCompare(b.reason));

    const record: DecisionRecord = { ...entry, components, files, findings: [] };
    record.findings = matchFindings(record, findings);
    return record;
  });
}

export function loadDecisions(root: string, lastCheck: { errors: Finding[]; warnings: Finding[] } = { errors: [], warnings: [] }): DecisionRecord[] {
  const real = canonicalRoot(root);
  const signature = decisionsSignature(real, lastCheck);
  if (cache && cache.root === real && cache.signature === signature) return cache.records;
  const records = buildDecisions(real, lastCheck);
  cache = { root: real, signature, records };
  return records;
}

export function decisionSummaries(records: DecisionRecord[]): Array<Omit<DecisionRecord, 'body'>> {
  return records.map((record) => {
    const { body, ...rest } = record;
    void body;
    return rest;
  });
}

export function listDecisionHeadings(root: string): string[] {
  return loadDecisions(root).map((item) => item.heading);
}

export { lineOf };
