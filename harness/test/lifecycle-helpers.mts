// Helpers for the lifecycle tests (SB-0127): build a probe component whose beta/stable status is authorized
// the new way — an accepted, cited, approved lifecycle decision over the current contract digest, and a
// recorded green verification whose fingerprint matches. Nothing else (no stories, design, docs or audits).
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { contextFiles, implFiles, runInputs } from '../lib/evidence.mjs';
import { hashOf } from '../lib/files.mjs';
import { lifecycleDigest } from '../lib/lifecycle-decisions.mjs';
import { readJsonSync } from '../lib/files.mjs';
import type { DecisionEntry } from '../checks/x1-decisions.mjs';
import { must } from './helpers.mjs';
import type { ComponentContract } from '../../generated/types/contract.js';
import type { ComponentRegistry } from '../../generated/types/registry.js';

export const PROBE = {
  component: 'Probe', tag: 'sb-probe', platforms: ['web'], summary: 'A probe component used only by tests.',
  props: {}, anatomy: [{ name: 'root', role: 'container', parent: null }],
  tokens: { 'probe.bg': '{color.background}' },
  accessibility: { role: 'none', accessibleNameSource: 'none', keyboard: {}, contrast: [] },
  openQuestions: [],
} as const;

export const SPEC_FILE = 'playwright/tests/probe/probe.behavior.spec.ts';
export const CODE_FILE = 'src/components/probe/Probe.ts';

// The contract cites only the probe's own decision, so the digest excludes that decision's own body and the
// cite list itself: it is over the semantic contract plus the other cited decisions (none here).
export const probeDigest = (contract: ComponentContract, id: string = PROBE_ID): string => lifecycleDigest(contract, [], id);
export const PROBE_ID = 'SB-0777';

export interface ProbeOptions {
  status?: string;
  id?: string;
  target?: string;
  approvedBy?: string | null;
  proposal?: boolean;
  supersededBy?: string;
  supersede?: string;
  cite?: boolean;
  decision?: boolean;
  coverage?: string[];
  passing?: string[];
  realizations?: ComponentContract['realizations'];
}

const eol = (text: string): string => (/(\r?\n)---\1\1/.exec(text)?.[1] ?? '\n');

interface DecisionLines { id: string; target: string; proposal: boolean; supersede?: string; supersededBy?: string; approvedBy: string | null; contract: ComponentContract }

async function writeDecision(dir: string, logPath: string, { id, target, proposal, supersede, supersededBy, approvedBy, contract }: DecisionLines): Promise<void> {
  const text = await readFile(logPath, 'utf8');
  const sep = eol(text);
  const lines = [
    `### ${id} · 2026-12-09 · Probe ${target}`,
    `**Status:** ${proposal ? 'proposed' : 'accepted'}`,
    ...(supersede ? [`**Supersedes:** ${supersede}`] : []),
    ...(supersededBy ? [`**Superseded by:** ${supersededBy}`] : []),
    `**Component:** Probe`,
    `**Target-status:** ${target}`,
    ...(approvedBy ? [`**Approved-by:** ${approvedBy}`] : []),
    `**Contract-digest:** ${probeDigest({ ...contract }, id)}`,
    `**Context:** The probe is a test component.`,
    `**Decision:** Probe moves to ${target}.`,
    `**Why:** The tests cover it.`,
    `**Watch out:** Test only.`,
    '',
  ].join('\n') + '\n';
  let out = text.replace(/(\r?\n)---\1\1/, (m) => m + lines.replaceAll('\n', sep));
  out = /(^|\n)(- Components: )/.test(out)
    ? out.replace(/(^|\n)(- Components: )/, (_m, nl: string, head: string) => `${nl}${head}${id}, `)
    : out.replace('## Index\n', `## Index\n- Components: ${id}\n`);
  await writeFile(logPath, out);
}

export async function writeProbe(dir: string, options: ProbeOptions = {}): Promise<ComponentContract> {
  const { status = 'beta', id = PROBE_ID, target = status, approvedBy = 'Davecelot', proposal = false, supersededBy, supersede, cite = true, decision = true, coverage, realizations } = options;
  const contract = {
    ...PROBE, status, version: '0.1.0',
    decisions: decision && cite ? [id] : [],
    realizations: realizations ?? {
      web: {
        status: 'complete', files: [CODE_FILE], spec: SPEC_FILE,
        ...(coverage === undefined ? {} : { coverage }),
      },
    },
  } as unknown as ComponentContract;
  await mkdir(join(dir, 'spec/components/probe'), { recursive: true });
  await writeFile(join(dir, 'spec/components/probe/contract.json'), JSON.stringify(contract, null, 2) + '\n');
  const logPath = join(dir, 'spec/decisions/DECISIONS.md');
  if (decision) {
    await writeDecision(dir, logPath, { id, target, proposal, supersede, supersededBy, approvedBy, contract });
  }
  // Registry and code and spec and evidence.
  const registryPath = join(dir, 'spec/registry.json');
  const registry = must(readJsonSync<ComponentRegistry>(registryPath), 'the fixture registry');
  let entry = registry.components.find((c) => c.name === 'Probe');
  if (!entry) { entry = { name: 'Probe', tier: 1 } as ComponentRegistry['components'][number]; registry.components.push(entry); }
  entry.status = status as ComponentRegistry['components'][number]['status'];
  entry.tag = 'sb-probe';
  await writeFile(registryPath, JSON.stringify(registry, null, 2) + '\n');
  await mkdir(join(dir, 'src/components/probe'), { recursive: true });
  await writeFile(join(dir, CODE_FILE), "import { LitElement, html } from 'lit';\nexport class SbProbe extends LitElement {\n  render() { return html`<div></div>`; }\n}\ncustomElements.define('sb-probe', SbProbe);\n");
  await mkdir(join(dir, 'playwright/tests/probe'), { recursive: true });
  await writeFile(join(dir, SPEC_FILE), "// probe behavior spec\nimport { expect, test } from '../../fixtures';\ntest('renders a native button named by its label', () => {});\ntest('variant and size reflect', () => {});\n");
  return contract;
}

export async function writeGreen(dir: string, contract: ComponentContract, { id = PROBE_ID, passing = ['renders a native button named by its label', 'variant and size reflect'], stale = false, entries = [] }: { id?: string; passing?: string[]; stale?: boolean; entries?: DecisionEntry[] } = {}): Promise<void> {
  const spec = contract.realizations?.web?.spec ?? SPEC_FILE;
  const inputs = runInputs(dir, 'probe', contract, spec);
  const evidence = {
    green: {
      on: '2026-12-09', ...inputs, failed: 0, total: 2, passing,
      scope: stale ? `sha256:${'0'.repeat(64)}` : lifecycleDigest(contract, entries, id),
    },
  };
  await writeFile(join(dir, 'spec/components/probe/evidence.json'), JSON.stringify(evidence, null, 2) + '\n');
}

// A minimal harness/catalog unit for probe, like catalog:build would write: one blob per file (a placeholder where
// the project does not have the file).
export async function installUnit(dir: string, name: string, contract: ComponentContract): Promise<string[]> {
  const spec = contract.realizations?.web?.spec ?? SPEC_FILE;
  const files = [...new Set([`spec/components/${name}/contract.json`, spec, ...implFiles(dir, name, contract), ...contextFiles(dir, name, contract, spec)])];
  const unit = { name, component: 'Probe', displayName: 'Probe', tier: 1, status: 'beta', tag: 'sb-probe', prefix: 'sb', dependsOn: [], uses: [], files: [] as { path: string; hash: string }[] };
  for (const file of files) {
    const content = existsSync(join(dir, file)) ? await readFile(join(dir, file), 'utf8') : `// shipped by the unit: ${file}\n`;
    const hash = hashOf(content);
    unit.files.push({ path: file, hash });
    await mkdir(join(dir, 'harness/catalog', name, 'files'), { recursive: true });
    await writeFile(join(dir, 'harness/catalog', name, 'files', hash), content);
  }
  await mkdir(join(dir, 'harness/catalog', name), { recursive: true });
  await writeFile(join(dir, 'harness/catalog', name, 'manifest.json'), JSON.stringify(unit, null, 2) + '\n');
  return files;
}
