import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { decisionLog, lifecycleDigest, lifecycleOf, verifyLifecycle } from '../lib/lifecycle-decisions.mjs';
import { catalogContext, catalogEvidence, type CatalogEvidence } from '../lib/evidence-catalog.mjs';
import { isGreen, readEvidence, runInputs, sameRunInputs, type Run } from '../lib/evidence.mjs';
import type { DecisionEntry } from './x1-decisions.mjs';
import type { ComponentRegistry } from '../../generated/types/registry.js';
import type { Realization } from '../../generated/types/contract.js';
import type { CheckContext, CheckIssue, CheckResult } from './types.mjs';

export const id = 'R1';
export const title = 'Registry statuses are backed by decisions and evidence';

const kebab = (s: string): string => s.toLowerCase().replace(/ /g, '-');
const RANK: Record<ComponentRegistry['components'][number]['status'], number> = { planned: 0, draft: 1, wip: 2, beta: 3, stable: 4, deprecated: 5, 'code-only': 3 };

// Lifecycle (SB-0127): planned needs nothing; draft/wip need a valid contract (C1). beta, stable and
// code-only (treated as beta-equivalent) need an accepted lifecycle decision (explicitly approved and cited,
// over the current contract digest), a coded web realization and a behavior spec, and a recorded green
// verification whose fingerprint still matches; stable also needs its declared coverage matched by passing
// tests. deprecated and demotions need only an accepted decision. Stories, design realizations, audits and
// documentation are not lifecycle requirements; a missing decision is a migration warning until the team
// accepts one (or lifecycle.requireDecisions turns it into an error).
export function run({ root, all, registry, previous, config }: CheckContext): CheckResult {
  const errors: CheckIssue[] = [];
  const warnings: CheckIssue[] = [];
  const c3 = previous.find((r) => r.id === 'C3');
  const entries = decisionLog(root);
  const renameContext = catalogContext(root, config.prefix ?? undefined);
  for (const c of registry.components) {
    const name = kebab(c.name);
    const rank = RANK[c.status];
    const contract = all.contracts.find((x) => x.name === name)?.contract;
    const fail = (msg: string, fix: string, file = 'spec/registry.json') => errors.push({ file, token: c.name, msg: `${c.status}: ${msg}`, fix });
    if (rank >= 1 && !contract) { fail('no contract', 'Write spec/components/<name>/contract.json or set status planned.'); continue; }
    if (rank < 3) continue;
    const open = (contract?.openQuestions ?? []).filter((q) => q.status === 'open');
    if (open.length) fail(`${open.length} open question(s)`, 'Answer them before this status.');
    if (!contract) continue;
    const unit = catalogEvidence(root, name, renameContext);
    const verdict = verifyLifecycle(entries, { component: c.name, status: c.status, contract, needApproval: c.status !== 'deprecated', catalogContract: unit?.contract });
    if (!verdict.ok) {
      if (!lifecycleOf(entries, c.name).length && config.lifecycle?.requireDecisions !== true) {
        warnings.push({ file: 'spec/decisions/DECISIONS.md', token: c.name, msg: `${c.status}: no lifecycle decision yet (pre-migration)`, fix: 'Run migrate lifecycle-decisions, review the proposed records, and have a person accept one.' });
        continue;
      }
      for (const e of verdict.errors) fail(e.msg, e.fix, 'spec/decisions/DECISIONS.md');
      continue;
    }
    const decision = verdict.decision!;
    if (c.status === 'deprecated') continue; // a decision only; no output may be required to deprecate
    // Demotion (a superseded accepted decision for a higher status): no output may prevent it either.
    const higher = lifecycleOf(entries, c.name).some((e) => e.status === 'accepted' && e.id !== decision.id && rankOf(e.target) > rank);
    if (higher) continue;
    const web: Realization = contract.realizations?.web || {};
    if (!web.files?.length) fail('no coded realization declared', 'List the implementation files in realizations.web.files.');
    for (const f of web.files ?? []) if (!existsSync(join(root, f))) fail(`missing ${f}`, 'Build it, or lower the status.');
    const spec = web.spec;
    if (!spec) fail('no behavior spec declared', 'List the Playwright behavior spec in realizations.web.spec.');
    else if (!existsSync(join(root, spec))) fail(`missing ${spec}`, 'Write the behavior spec from the contract.');
    if (c3?.errors.some((e) => (web.files ?? []).includes(e.file ?? ''))) fail('contract/code parity errors (C3)', 'Fix C3 first.');
    const green = readEvidence(root, name).green;
    const fresh = isGreen(green) && spec !== null && spec !== undefined && existsSync(join(root, spec))
      && matchesInputs(green, runInputs(root, name, contract, spec), unit) && matchesScope(green, contract, unit, entries, decision.id);
    if (!fresh) {
      fail(isGreen(green) ? 'the recorded green evidence is stale (the contract, its cited decisions, the code, the spec or the test setup changed)' : 'no recorded green verification',
        `Run sketchbook evidence green ${name} and record the passing run.`);
    } else if (rank >= 4) {
      const coverage = web.coverage ?? [];
      const missing = uncovered(coverage, green.passing ?? []);
      // Prefix and token rewrites change coverage entries and recorded titles independently: the shipped spelling counts too.
      const unitCoverage = unit?.contract.realizations?.web?.coverage ?? [];
      if (!coverage.length) fail('no coverage declared for stable', 'List the contract behaviors the tests cover in realizations.web.coverage.');
      else if (missing.length && (!unitCoverage.length || uncovered(unitCoverage, green.passing ?? []).length)) {
        fail(`coverage with no passing test: ${missing.join(', ')}`, 'Cover them in the behavior spec and record green again, or lower the status.');
      }
    }
  }
  return { errors, warnings };
}

const rankOf = (status: string | undefined): number => (status && status in RANK ? RANK[status as keyof typeof RANK] : -1);

// A green run recorded before a mechanical rename matches the project's files with the renames undone (SB-0060).
const matchesInputs = (green: Run, current: Parameters<typeof sameRunInputs>[1], unit: CatalogEvidence | null): boolean =>
  sameRunInputs(green, current) || (unit !== null && sameRunInputs(green, unit.runInputs));

const matchesScope = (green: Run, contract: object, unit: CatalogEvidence | null, entries: DecisionEntry[], id: string | undefined): boolean =>
  green.scope === lifecycleDigest(contract, entries, id) || (unit !== null && green.scope === lifecycleDigest(unit.contract, entries, id));

const uncovered = (coverage: string[], passing: string[]): string[] => {
  const titles = passing.map((t) => t.toLowerCase());
  return coverage.filter((entry) => !titles.some((t) => t.includes(entry.toLowerCase())));
};
