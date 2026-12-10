// sketchbook promote <names...> --to <status> --by "Person Name" (SB-0127): register the accepted lifecycle
// decision a beta/stable/deprecated (or demoted) status needs, cite it, and move the contract and registry
// statuses together. Preflight runs the same gates R1 enforces before anything is written; a batch stops on
// the first failed preflight with no writes at all. It never creates design, story, doc or audit outputs.
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { kebab } from '../../commands/catalog.mjs';
import { parseJson } from '../../lib/files.mjs';
import { proposeDecision } from '../../lib/decisions.mjs';
import { decisionLog, currentLifecycle, lifecycleDigest } from '../../lib/lifecycle-decisions.mjs';
import { isGreen, readEvidence, runInputs, sameRunInputs } from '../../lib/evidence.mjs';
import type { ComponentContract, Realization } from '../../../generated/types/contract.js';
import type { ComponentRegistry } from '../../../generated/types/registry.js';
import type { IssueLike } from '../types.mjs';
import type { Command, OptionSpecs } from '../types.mjs';

const options = {
  to: { type: 'string', value: 'status', description: 'Target status: beta, stable or deprecated. A lower status demotes; the decision-only transitions (planned, draft, wip) are not promote’s job' },
  by: { type: 'string', value: 'name', description: 'The person approving the decision (required for beta and stable; never fabricated)' },
  propose: { type: 'boolean', description: 'Register a proposed decision and cite it, without accepting anything or moving a status' },
} satisfies OptionSpecs;

const TARGETS = ['beta', 'stable', 'deprecated', 'draft', 'wip', 'planned'] as const;
type Target = typeof TARGETS[number];
const RANK = { planned: 0, draft: 1, wip: 2, beta: 3, stable: 4, deprecated: 5, 'code-only': 3 };
const rankOf = (status: string): number => (RANK as Record<string, number>)[status] ?? -1;

interface Claim { name: string; label: string; contract: ComponentContract; contractText: string; to: Target; cur: string; needsGates: boolean }

const decisionsFile = 'spec/decisions/DECISIONS.md';
const registryFile = 'spec/registry.json';

// The beta/stable gates, exactly the ones R1 enforces, checked before promote writes anything. Every failure
// names the missing piece: the contract, the implementation, the behavior spec, the coverage or fresh verification.
function preflightGates(root: string, name: string, label: string, contract: ComponentContract, to: Target, digest: string): IssueLike[] {
  const issues: IssueLike[] = [];
  const fail = (file: string, msg: string, fix: string): void => { issues.push({ file, token: label, msg, fix }); };
  const open = (contract.openQuestions ?? []).filter((q) => q.status === 'open');
  if (open.length) fail(`spec/components/${name}/contract.json`, `${open.length} open question(s) must be answered before ${to}`, 'Answer them in the contract (or record a decision that closes them).');
  const web: Realization = contract.realizations?.web ?? {};
  if (!web.files?.length) { fail(`spec/components/${name}/contract.json`, 'no coded realization declared', 'List the implementation files in realizations.web.files.'); }
  for (const f of web.files ?? []) if (!existsSync(join(root, f))) { fail(`spec/components/${name}/contract.json`, `missing implementation file ${f}`, 'Build it (the piece still missing is the implementation), or lower the status.'); }
  const spec = web.spec;
  if (!spec) { fail(`spec/components/${name}/contract.json`, 'no behavior spec declared', 'List the Playwright behavior spec in realizations.web.spec.'); }
  else if (!existsSync(join(root, spec))) { fail(`spec/components/${name}/contract.json`, `missing behavior spec ${spec}`, 'Write the spec from the contract (the piece still missing is the declared behavior spec).'); }
  const green = readEvidence(root, name).green;
  if (!isGreen(green) || !spec || !existsSync(join(root, spec))) fail('spec/components/<name>/evidence.json', 'no recorded green verification', `Run sketchbook evidence green ${name} and record the passing run.`);
  else if (!sameRunInputs(green, runInputs(root, name, contract, spec)) || green.scope !== digest) {
    fail('spec/components/<name>/evidence.json', 'the recorded green verification is stale (the contract, its cited decisions, the code, the spec or the test setup changed)', `Run sketchbook evidence green ${name} again.`);
  } else if (rankOf(to) >= 4) {
    const coverage = web.coverage ?? [];
    const passing = (green?.passing ?? []).join('\n').toLowerCase();
    const missing = coverage.filter((t) => !passing.includes(t.toLowerCase()));
    if (!coverage.length) fail(`spec/components/${name}/contract.json`, 'no coverage declared for stable', 'List the contract behaviors the tests cover in realizations.web.coverage.');
    else if (missing.length) fail(`spec/components/${name}/contract.json`, `coverage with no passing test: ${missing.join(', ')}`, 'Cover them in the behavior spec and record green again, or lower the status.');
  }
  return issues;
}

function transition(label: string, cur: string, to: Target): { msg: string; fix: string } | null {
  if (cur === to) return { msg: `${label} is already ${to}`, fix: 'Pick another target, or review the current status with sketchbook list.' };
  const rankTo = rankOf(to);
  const rankCur = rankOf(cur);
  if (rankTo < 0 || rankCur < 0) return { msg: `unknown status (${cur} -> ${to})`, fix: `Use one of ${TARGETS.join(', ')}.` };
  if (rankTo < 3 && rankTo >= rankCur) {
    return { msg: `promote records decisions; ${cur} -> ${to} needs none`, fix: 'Set the status in spec/registry.json and the contract directly (they must stay equal), then run sketchbook check.' };
  }
  return null;
}

const cite = (contract: ComponentContract, id: string): ComponentContract =>
  ({ ...contract, decisions: [...new Set([...(contract.decisions ?? []), id])] });

const verb = (label: string, cur: string, to: Target): string =>
  rankOf(to) > rankOf(cur) && to !== 'deprecated' ? `Promote ${label} to ${to}` : to === 'deprecated' ? `Deprecate ${label}` : `Demote ${label} to ${to}`;

export default {
  name: 'promote',
  group: 'components',
  summary: 'Register the accepted lifecycle decision a status change needs and move the contract and registry statuses together. Preflight checks the same gates R1 enforces before writing; --propose only records a proposal and cites it.',
  args: [{ name: 'Component Name', required: true, variadic: true, description: 'Components to promote in one batch (one decision each; nothing is written if a preflight fails)' }],
  options,
  examples: ['sketchbook promote button --to beta --by "Ana Diaz"', 'sketchbook promote button switch --to stable --by "Ana Diaz"', 'sketchbook promote alert --to deprecated', 'sketchbook promote card --to beta --propose', 'sketchbook promote switch --to stable --by "Ana Diaz" --dry-run'],
  mutates: true,
  dryRun: true,
  async run({ root, args, options, dryRun, out }) {
    const to = (options.to ?? '').trim().toLowerCase() as Target;
    if (!TARGETS.includes(to)) {
      return { exitCode: 1, errors: [{ msg: `--to must be one of ${TARGETS.join(', ')}`, fix: 'sketchbook promote <name> --to beta --by "<name>"' }] };
    }
    const by = options.by?.trim();
    const names = [...new Set(args.map(kebab))].filter(Boolean);
    if (!names.length) return { exitCode: 1, errors: [{ msg: 'name at least one component', fix: `sketchbook promote <name> --to ${to === 'deprecated' ? 'deprecated' : 'beta'} --by "<name>"` }] };

    const registry = parseJson<ComponentRegistry>(await readFile(join(root, registryFile), 'utf8'));
    const statusOf = new Map(registry.components.map((c) => [kebab(c.name), c]));
    const entries = decisionLog(root);
    const claims: Claim[] = [];
    const issue = (file: string, msg: string, fix: string, token?: string): IssueLike => ({ file, msg, fix, ...(token ? { token } : {}) });
    for (const name of names) {
      const label = registry.components.find((c) => kebab(c.name) === name)?.name ?? name;
      const contractFile = `spec/components/${name}/contract.json`;
      if (!statusOf.has(name)) return { exitCode: 1, errors: [issue(registryFile, `${name} is not in the registry`, 'Add it first (sketchbook add).', label)] };
      if (!existsSync(join(root, contractFile))) return { exitCode: 1, errors: [issue(contractFile, `${label}: no contract`, 'Write spec/components/<name>/contract.json, or set status planned.', label)] };
      const contractText = await readFile(join(root, contractFile), 'utf8');
      const contract = parseJson<ComponentContract>(contractText);
      const cur = statusOf.get(name)!.status ?? 'planned';
      const bad = transition(label, cur, to);
      if (bad) return { exitCode: 1, errors: [issue(registryFile, bad.msg, bad.fix, label)] };
      // Approval is a person's act: promote records the approver, it never invents one. Deprecation alone
      // authorizes without a name; every other accepted lifecycle decision needs one (R1 reads it).
      const needsGates = (to === 'beta' || to === 'stable') && rankOf(to) >= rankOf(cur);
      if (!options.propose && to !== 'deprecated' && !by) {
        return { exitCode: 1, errors: [issue(decisionsFile, `${label}: moving to ${to} needs the approving person`, `sketchbook promote ${name} --to ${to} --by "<name>" (or --propose to register a proposal without approving)`, label)] };
      }
      const digest = lifecycleDigest(contract, entries);
      if (needsGates && !options.propose) {
        const issues = preflightGates(root, name, label, contract, to, digest);
        if (issues.length) return { exitCode: 1, errors: issues };
      }
      claims.push({ name, label, contract, contractText, to, cur, needsGates });
    }

    if (dryRun) {
      for (const c of claims) out(`Would ${options.propose ? `propose a decision for ${c.label} (${c.to}) and cite it` : `record the accepted decision, cite it, and set ${c.label} to ${c.to} in the contract and the registry`}.`);
      return { changed: [decisionsFile, ...claims.flatMap((c) => [`spec/components/${c.name}/contract.json`, registryFile])], data: { target: to, propose: Boolean(options.propose), components: claims.map((c) => c.label) } };
    }

    // Snapshot everything the batch touches; a failed post-write check rolls the whole batch back.
    const before = new Map<string, string>();
    for (const file of [decisionsFile, registryFile, ...claims.map((c) => `spec/components/${c.name}/contract.json`)]) {
      before.set(file, await readFile(join(root, file), 'utf8'));
    }
    const ids: string[] = [];
    for (const c of claims) {
      const supersedes = currentLifecycle(entries, c.label)[0]?.id;
      const id = await proposeDecision(root, {
        title: verb(c.label, c.cur, c.to),
        status: options.propose ? 'proposed' : 'accepted',
        supersedes,
        section: 'Components',
        fields: [`**Component:** ${c.label}`, `**Target-status:** ${c.to}`, ...(options.propose || !by || to === 'deprecated' ? [] : [`**Approved-by:** ${by}`]), `**Contract-digest:** ${lifecycleDigest(c.contract, entries)}`],
        context: `The contract and its recorded evidence support moving ${c.label} to ${c.to}.`,
        decision: `${c.label} moves to ${c.to}.${supersedes ? ` This record supersedes ${supersedes}.` : ''}`,
        why: c.needsGates ? 'The coded realization, behavior spec and current green verification satisfy the gates R1 enforces.' : 'A status change at this step needs only an accepted decision.',
        watchOut: 'Accepted decisions are read-only: change the status again with a new decision that supersedes this one.',
      });
      ids.push(id);
      const withCite = cite(c.contract, id);
      const next = options.propose ? withCite : { ...withCite, status: c.to };
      await writeFile(join(root, `spec/components/${c.name}/contract.json`), JSON.stringify(next, null, 2) + '\n');
      if (!options.propose) {
        const entry = statusOf.get(c.name)!;
        entry.status = c.to as ComponentRegistry['components'][number]['status'];
      }
    }
    if (!options.propose) await writeFile(join(root, registryFile), JSON.stringify(registry, null, 2) + '\n');

    const changed = [decisionsFile, ...claims.map((c) => `spec/components/${c.name}/contract.json`), ...(options.propose ? [] : [registryFile])];
    if (options.propose) {
      out(`Proposed ${ids.join(', ')} and cited ${ids.length === 1 ? 'it' : 'them'} in the contract${claims.length > 1 ? 's' : ''}. Nothing was accepted and no status moved.`);
      return { changed, data: { proposals: ids, components: claims.map((c) => c.label) }, next: 'A person reviews each record, fills in anything missing, and sets its Status to accepted.' };
    }

    // The relevant checks over the written state; unrelated components' findings do not block this batch.
    // Dynamically imported: a static import would cycle back into checks/run.mjs while it runs (G1 loads the
    // whole command registry through cliDocs).
    const report = await (await import('../../checks/run.mjs')).runChecks(root, { only: ['C1', 'C3', 'X1', 'R1'] });
    const mine = report.results.flatMap((r) => r.errors.map((e) => ({ ...e, check: r.id }))).filter((e) =>
      ids.includes(e.token ?? '') || claims.some((c) => e.token === c.label || e.token === c.name || (e.file ?? '').includes(`spec/components/${c.name}/`)));
    if (mine.length) {
      for (const [file, text] of before) await writeFile(join(root, file), text);
      out('The written state did not pass the checks; the batch was rolled back.');
      return { exitCode: 1, errors: mine, next: 'Fix the reported problem, then run the command again.' };
    }
    out(`${claims.map((c) => c.label).join(', ')}: recorded the accepted decision${claims.length > 1 ? 's' : ''} ${ids.join(', ')} and set the contract and registry status to ${to}.`);
    return {
      changed,
      data: { decisions: ids, target: to, components: claims.map((c) => c.label) },
      next: `Run sketchbook check to verify. Re-promotion later records a new decision that supersedes this one.`,
    };
  },
} satisfies Command<typeof options>;
