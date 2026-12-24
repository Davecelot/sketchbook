import { lstatSync } from 'node:fs';
import { canonicalRoot } from '../../../../harness/plugin-core/paths.mjs';
import type { DecisionFileLink, DecisionFindingLink, DecisionRecord } from '../shared/decisions.js';
import { containedRealpath, lineOf, readContainedFile, walkContainedFiles } from './safe-fs.js';
import type { Finding } from './workspace.js';

const HEADING = /^### (SB-\d{4}) · (\d{4}-\d{2}-\d{2}) · (.+)$/;
const PATH_IN_TEXT = /`((?:spec|src|playwright|harness|docs|generated|apps)\/[A-Za-z0-9_./-]+)`|(?:^|[\s(])((?:spec|src|playwright|harness|docs|generated|apps)\/[A-Za-z0-9_./-]+\.[A-Za-z0-9]+)/g;
const MAX_MENTION_FILES = 24;
const MAX_SCAN_FILES = 1800;

interface RegistryComponent {
  name: string;
  path: string;
  tag: string;
}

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

function explicitComponentMatch(entry: { title: string; body: string }, component: RegistryComponent, slug: string, mentionedInSpec: boolean): boolean {
  if (mentionedInSpec) return true;
  const body = entry.body;
  if (body.includes(`sb-${slug}`) || body.includes(`spec/components/${slug}`)) return true;
  const ticks = [...body.matchAll(/`([^`]+)`/g)].map((match) => match[1] ?? '');
  if (ticks.some((tick) => tick === component.name || tick === slug || tick === component.tag || tick === `sb-${slug}`)) return true;
  return new RegExp(`^Migrate\\s+${escapeRegExp(component.name)}\\b`, 'i').test(entry.title);
}

function parseEntries(text: string): Array<Omit<DecisionRecord, 'components' | 'files' | 'findings'>> {
  const lines = text.split('\n');
  const starts: Array<{ index: number; id: string; date: string; title: string; heading: string }> = [];
  for (let i = 0; i < lines.length; i += 1) {
    const match = HEADING.exec(lines[i] ?? '');
    if (!match) continue;
    starts.push({ index: i, id: match[1] ?? '', date: match[2] ?? '', title: match[3] ?? '', heading: lines[i] ?? '' });
  }
  return starts.map((start, order) => {
    const end = starts[order + 1]?.index ?? lines.length;
    const body = lines.slice(start.index, end).join('\n').trim();
    const status = /^\*\*Status:\*\*\s*(.+)$/m.exec(body)?.[1]?.trim() ?? '';
    const decision = /^\*\*Decision:\*\*\s*([\s\S]*?)(?=\n\*\*[A-Za-z]|\n### |$)/m.exec(body)?.[1]?.trim() ?? '';
    const why = /^\*\*Why:\*\*\s*([\s\S]*?)(?=\n\*\*[A-Za-z]|\n### |$)/m.exec(body)?.[1]?.trim() ?? '';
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
    if (!lstatSync(physical).isFile()) return null;
  } catch {
    return null;
  }
  return cleaned;
}

function scanMentions(root: string, ids: Set<string>): Map<string, string[]> {
  const hits = new Map<string, string[]>();
  for (const id of ids) hits.set(id, []);
  const roots = ['spec/components', 'playwright/tests', 'src', 'harness/test', 'docs'];
  let scanned = 0;
  for (const start of roots) {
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
  const needles = [entry.id, ...entry.components.map((item) => item.slug), ...entry.components.map((item) => item.name), ...entry.files.map((item) => item.path)];
  return findings
    .filter((finding) => {
      const hay = `${finding.check} ${finding.file ?? ''} ${finding.message} ${finding.token ?? ''}`;
      return needles.some((needle) => needle && hay.toLowerCase().includes(needle.toLowerCase()));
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

export function loadDecisions(root: string, lastCheck: { errors: Finding[]; warnings: Finding[] } = { errors: [], warnings: [] }): DecisionRecord[] {
  const real = canonicalRoot(root);
  const text = readContainedFile(real, 'spec/decisions/DECISIONS.md', 2_097_152);
  if (!text) return [];
  const parsed = parseEntries(text);
  parsed.sort((a, b) => b.id.localeCompare(a.id) || b.date.localeCompare(a.date) || b.line - a.line);
  const registry = loadRegistry(real);
  const mentions = scanMentions(real, new Set(parsed.map((item) => item.id)));
  const findings = [...lastCheck.errors, ...lastCheck.warnings];

  const componentFiles = new Map<string, string>();
  for (const component of registry) {
    const slug = component.path.split('/').pop() ?? component.name.toLowerCase();
    const files = walkContainedFiles(real, component.path, { extensions: ['.json', '.md'], maxFiles: 40 });
    componentFiles.set(slug, files.map((rel) => readContainedFile(real, rel) ?? '').join('\n'));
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
      const safe = existingPath(real, rel);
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

export function listDecisionHeadings(root: string): string[] {
  return loadDecisions(root).map((item) => item.heading);
}

export { lineOf };
