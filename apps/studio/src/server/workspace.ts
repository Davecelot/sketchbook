import { relative } from 'node:path';
import { canonicalRoot } from '../../../../harness/plugin-core/paths.mjs';
import { containedRealpath, readContainedFile, walkContainedFiles } from './safe-fs.js';
import { contractHasExamples, defaultExamples, exampleContext } from '../../../../harness/lib/preview-examples.mjs';

const TOKEN_FILE = /^spec\/tokens\/(?:[A-Za-z0-9._-]+\/)*[A-Za-z0-9._-]+\.tokens\.json$/;
const COMPONENT_CONTRACT = /^spec\/components\/[A-Za-z0-9._-]+\/contract\.json$/;
const COMPONENT_STYLES = /^src\/components\/[A-Za-z0-9._-]+\/[A-Za-z0-9._-]+\.styles\.ts$/;

export interface ComponentRow {
  name: string;
  tag: string;
  status: string;
  version: string;
  path: string;
  props: number;
  driftNotes: number;
  parity: string;
  evidence: { green: string | null; failed: number; total: number; passing: number };
  issues: Array<{ kind: 'Drift' | 'Evidence' | 'Review'; message: string }>;
}

export interface Finding {
  severity: 'error' | 'warning' | 'info';
  check: string;
  file: string | null;
  message: string;
  token?: string;
  fix: string | null;
  expected?: string;
  measured?: string;
  kind?: 'color' | 'spacing' | 'radius' | 'type' | 'other';
}

function readJson<T>(root: string, rel: string): T | null {
  const text = readContainedFile(root, rel);
  if (!text) return null;
  return JSON.parse(text) as T;
}

export function documentedDriftNotes(contract: { realizations?: { web?: { drift?: unknown[] } } } | null): number {
  const drift = contract?.realizations?.web?.drift;
  return Array.isArray(drift) ? drift.length : 0;
}

export function driftNotesLabel(count: number): string {
  if (!count) return 'None';
  return count === 1 ? '1 note' : `${count} notes`;
}

export function isStudioReadablePath(rel: string): boolean {
  if (!rel || rel.includes('..') || rel.startsWith('/') || rel.includes('\\') || rel.includes('\0')) return false;
  return TOKEN_FILE.test(rel) || COMPONENT_CONTRACT.test(rel) || COMPONENT_STYLES.test(rel) || rel === 'generated/css/tokens.css';
}

export function readStudioFile(root: string, rel: string): { path: string; text: string } | null {
  if (!isStudioReadablePath(rel)) return null;
  const realRoot = canonicalRoot(root);
  const physical = containedRealpath(realRoot, rel);
  if (!physical) return null;
  const resolvedRel = relative(realRoot, physical).replaceAll('\\', '/');
  if (!isStudioReadablePath(resolvedRel)) return null;
  const text = readContainedFile(root, rel);
  if (text == null) return null;
  return { path: rel, text };
}

export function loadWorkspace(root: string, lastCheck: { errors: Finding[]; warnings: Finding[]; at: string | null; exitCode: number | null }) {
  const real = canonicalRoot(root);
  const registry = readJson<{ components: Array<{ name: string; status: string; tag: string; path: string }> }>(real, 'spec/registry.json');
  const brand = readJson<{ name?: string }>(real, 'brand.config.json');
  const folder = real.split(/[\\/]/).filter(Boolean).at(-1) ?? 'workspace';
  const config = readJson<{ prefix?: string }>(real, 'harness.config.json');
  const project = Boolean(containedRealpath(real, 'harness.config.json'));
  const components: ComponentRow[] = [];
  for (const entry of registry?.components ?? []) {
    const contract = readJson<{ version?: string; tag?: string; status?: string; props?: Record<string, unknown>; realizations?: { web?: { drift?: unknown[] } } }>(real, `${entry.path}/contract.json`);
    const evidence = readJson<{ green?: { on?: string; failed?: number; total?: number; passing?: string[] } }>(real, `${entry.path}/evidence.json`);
    const issues: ComponentRow['issues'] = [];
    const failed = evidence?.green?.failed ?? 0;
    const total = evidence?.green?.total ?? 0;
    if (!evidence?.green) issues.push({ kind: 'Evidence', message: 'No green evidence recorded.' });
    else if (failed > 0) issues.push({ kind: 'Evidence', message: `${failed} of ${total} evidence tests failed.` });
    const driftNotes = documentedDriftNotes(contract);
    if ((contract?.status ?? entry.status) !== 'stable' && (contract?.status ?? entry.status) !== 'ready') {
      issues.push({ kind: 'Review', message: `Contract status is ${contract?.status ?? entry.status}.` });
    }
    for (const finding of [...lastCheck.errors, ...lastCheck.warnings]) {
      if (finding.file && finding.file.includes(`/${entry.path.split('/').pop()}/`)) {
        issues.push({ kind: 'Review', message: finding.message });
      }
    }
    const props = contract?.props ? Object.keys(contract.props).length : 0;
    components.push({
      name: entry.name,
      tag: contract?.tag ?? entry.tag,
      status: contract?.status ?? entry.status,
      version: contract?.version ?? '0.0.0',
      path: entry.path,
      props,
      driftNotes,
      parity: driftNotesLabel(driftNotes),
      evidence: {
        green: evidence?.green?.on ?? null,
        failed,
        total,
        passing: evidence?.green?.passing?.length ?? 0,
      },
      issues,
    });
  }

  const findings: Finding[] = [
    ...lastCheck.errors.map((item) => ({ ...item, severity: 'error' as const })),
    ...lastCheck.warnings.map((item) => ({ ...item, severity: 'warning' as const })),
  ];

  const attention = components.filter((row) => row.issues.length);
  const ready = components.filter((row) => !row.issues.length);
  return {
    name: brand?.name && brand.name !== 'default' ? brand.name : folder,
    prefix: config?.prefix ?? 'sb',
    project,
    root: real,
    components,
    attention,
    ready,
    findings,
    lastCheckAt: lastCheck.at,
    lastCheckExit: lastCheck.exitCode,
    health: {
      attention: attention.length,
      ready: ready.length,
      total: components.length,
      contracts: attention.filter((row) => row.issues.some((issue) => issue.kind === 'Review')).length,
      checks: lastCheck.errors.length,
      tokens: findings.filter((item) => item.check?.startsWith('T')).length,
    },
  };
}

export function componentDetail(root: string, name: string) {
  const real = canonicalRoot(root);
  const registry = readJson<{ components: Array<{ name: string; path: string; tag: string; status: string }> }>(real, 'spec/registry.json');
  const entry = registry?.components.find((item) => item.name === name || item.tag === name || item.path.endsWith(`/${name}`));
  if (!entry) return null;
  const contract = readJson<Record<string, unknown>>(real, `${entry.path}/contract.json`);
  const evidence = readJson<Record<string, unknown>>(real, `${entry.path}/evidence.json`);
  if (contract && !contractHasExamples(contract)) contract.examples = defaultExamples(contract, exampleContext(real));
  return { entry, contract, evidence };
}

export function listTokenFiles(root: string): string[] {
  return walkTokenFiles(root).map((rel) => rel.replace(/^spec\/tokens\//, ''));
}

export function walkTokenFiles(root: string): string[] {
  return walkContainedFiles(root, 'spec/tokens', { extensions: ['.tokens.json'] }).filter((rel) => TOKEN_FILE.test(rel));
}
