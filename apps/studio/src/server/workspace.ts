import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { canonicalRoot, resolveInside } from '../../../../harness/plugin-core/paths.mjs';

export interface ComponentRow {
  name: string;
  tag: string;
  status: string;
  version: string;
  path: string;
  props: number;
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
  const path = resolveInside(root, rel);
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, 'utf8')) as T;
}

export function loadWorkspace(root: string, lastCheck: { errors: Finding[]; warnings: Finding[]; at: string | null; exitCode: number | null }) {
  const real = canonicalRoot(root);
  const registry = readJson<{ components: Array<{ name: string; status: string; tag: string; path: string }> }>(real, 'spec/registry.json');
  const brand = readJson<{ name?: string }>(real, 'brand.config.json');
  const folder = real.split(/[\\/]/).filter(Boolean).at(-1) ?? 'workspace';
  const config = readJson<{ prefix?: string }>(real, 'harness.config.json');
  const components: ComponentRow[] = [];
  for (const entry of registry?.components ?? []) {
    const contract = readJson<{ version?: string; tag?: string; status?: string; props?: Record<string, unknown>; realizations?: { web?: { drift?: unknown[] } } }>(real, `${entry.path}/contract.json`);
    const evidence = readJson<{ green?: { on?: string; failed?: number; total?: number; passing?: string[] } }>(real, `${entry.path}/evidence.json`);
    const issues: ComponentRow['issues'] = [];
    const failed = evidence?.green?.failed ?? 0;
    const total = evidence?.green?.total ?? 0;
    if (!evidence?.green) issues.push({ kind: 'Evidence', message: 'No green evidence recorded.' });
    else if (failed > 0) issues.push({ kind: 'Evidence', message: `${failed} of ${total} evidence tests failed.` });
    const drift = contract?.realizations?.web?.drift;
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
      parity: Array.isArray(drift) && drift.length ? 'drift' : 'aligned',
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
      drift: attention.filter((row) => row.issues.some((issue) => issue.kind === 'Drift')).length,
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
  return { entry, contract, evidence };
}

export function listDecisionHeadings(root: string): string[] {
  const path = resolveInside(root, 'spec/decisions/DECISIONS.md');
  if (!existsSync(path)) return [];
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter((line) => line.startsWith('### SB-'))
    .slice(-12);
}

export function listTokenFiles(root: string): string[] {
  const dir = resolveInside(root, 'spec/tokens/semantic');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((name) => name.endsWith('.tokens.json'));
}
