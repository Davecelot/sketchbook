// sketchbook migrate lifecycle-decisions (SB-0127): inventory the beta/stable/code-only (and deprecated)
// components whose status no current lifecycle decision governs, register a proposed decision for each and
// cite it. It accepts nothing and moves no status; a person reviews and accepts each proposal. It reports
// missing or stale verification and legacy usage, and --enable turns the pre-migration warning into an error
// once no component is left without a decision.
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { kebab } from '../../commands/catalog.mjs';
import { parseJson } from '../../lib/files.mjs';
import { proposeDecision } from '../../lib/decisions.mjs';
import { decisionLog, currentLifecycle, lifecycleDigest } from '../../lib/lifecycle-decisions.mjs';
import { isGreen, readEvidence, runInputs, sameRunInputs } from '../../lib/evidence.mjs';
import type { ComponentContract } from '../../../generated/types/contract.js';
import type { HarnessConfigJson } from '../../../generated/types/harness-config.js';
import type { ComponentRegistry } from '../../../generated/types/registry.js';
import type { Command, IssueLike, OptionSpecs } from '../types.mjs';

const options = {
  enable: { type: 'boolean', description: 'After a clean migration, set lifecycle.requireDecisions in harness.config.json so a missing decision is an error instead of a warning' },
} satisfies OptionSpecs;

const RANK = { planned: 0, draft: 1, wip: 2, beta: 3, stable: 4, deprecated: 5, 'code-only': 3 };
const rankOf = (status: string): number => (RANK as Record<string, number>)[status] ?? -1;

export default {
  name: 'migrate',
  group: 'project',
  summary: 'Move an existing project onto the decision-backed lifecycle: propose lifecycle decisions for statuses that have none, report missing or stale verification, and (with --enable) require decisions from then on.',
  args: [{ name: 'topic', required: true, description: 'lifecycle-decisions' }],
  subcommands: [{ name: 'lifecycle-decisions', usage: 'sketchbook migrate lifecycle-decisions', summary: 'Propose lifecycle decisions for beta/stable/code-only (and deprecated) components without one, cite them, and report missing or stale verification. Idempotent.', mutates: true, examples: ['sketchbook migrate lifecycle-decisions --dry-run', 'sketchbook migrate lifecycle-decisions --enable'] }],
  options,
  examples: ['sketchbook migrate lifecycle-decisions', 'sketchbook migrate lifecycle-decisions --enable', 'sketchbook migrate lifecycle-decisions --dry-run'],
  mutates: true,
  dryRun: true,
  async run({ root, args, options, dryRun, out }) {
    const topic = kebab(args.join(' '));
    if (topic !== 'lifecycle-decisions') {
      return { exitCode: 1, errors: [{ msg: 'the migration topic must be lifecycle-decisions', fix: 'sketchbook migrate lifecycle-decisions' }] };
    }
    const registry = parseJson<ComponentRegistry>(await readFile(join(root, 'spec/registry.json'), 'utf8'));
    const entries = decisionLog(root);
    const governed = (label: string): boolean => currentLifecycle(entries, label).length > 0;
    const targets = registry.components.filter((c) => rankOf(c.status ?? "planned") >= 3);

    const warnings: IssueLike[] = [];
    const lines: string[] = [];
    const proposed: { name: string; label: string; id?: string }[] = [];
    const config = parseJson<HarnessConfigJson>(await readFile(join(root, 'harness.config.json'), 'utf8'));

    for (const c of targets) {
      const name = kebab(c.name);
      const contractFile = `spec/components/${name}/contract.json`;
      if (governed(c.name)) { lines.push(`${c.name}: a lifecycle decision already governs it — nothing to do.`); continue; }
      if (!existsSync(join(root, contractFile))) {
        warnings.push({ file: contractFile, token: c.name, msg: `${c.status} with no contract`, fix: 'Write spec/components/<name>/contract.json, or set the status planned.' });
        continue;
      }
      const contract = parseJson<ComponentContract>(await readFile(join(root, contractFile), 'utf8'));
      if (dryRun) { lines.push(`Would propose a lifecycle decision for ${c.name} (Target-status: ${c.status}) and cite it in the contract.`); continue; }
      const id = await proposeDecision(root, {
        title: `Migrate ${c.name}: a lifecycle decision for ${c.status}`,
        status: 'proposed',
        section: 'Components',
        fields: [`**Component:** ${c.name}`, `**Target-status:** ${c.status}`, `**Contract-digest:** ${lifecycleDigest(contract, entries)}`],
        context: `${c.name} was ${c.status} before decisions governed statuses; the lifecycle migration recorded this decision for that status.`,
        decision: `${c.name} stays ${c.status}, authorized by this decision once it is accepted (Status accepted, plus Approved-by for beta and stable).`,
        why: 'The migration only records the decision; a person accepts it, and no approver is synthesized.',
        watchOut: 'Before accepting, check the Target-status still matches the registry and contract.',
      });
      proposed.push({ name, label: c.name, id });
      const withCite = { ...contract, decisions: [...new Set([...(contract.decisions ?? []), id])] };
      await writeFile(join(root, contractFile), JSON.stringify(withCite, null, 2) + '\n');
      lines.push(`${c.name}: proposed ${id} (Target-status: ${c.status}) and cited it in the contract.`);
    }

    // Verification and legacy-usage report, for proposals and already-governed components alike.
    const refreshed = decisionLog(root);
    for (const c of targets) {
      const name = kebab(c.name);
      const contractFile = `spec/components/${name}/contract.json`;
      if (!existsSync(join(root, contractFile))) continue;
      const contract = parseJson<ComponentContract>(await readFile(join(root, contractFile), 'utf8'));
      const web = contract.realizations?.web ?? {};
      const current = currentLifecycle(refreshed, c.name)[0];
      const digest = lifecycleDigest(contract, refreshed, current?.id);
      const green = readEvidence(root, name).green;
      const stale = (what: string, fix: string): void => { warnings.push({ file: contractFile, token: c.name, msg: what, fix }); };
      if (c.status !== 'deprecated') {
        if (!web.files?.length) stale('no coded realization declared', 'List the implementation files in realizations.web.files.');
        else for (const f of web.files) if (!existsSync(join(root, f))) stale(`missing implementation file ${f}`, 'Build it, or lower the status.');
        if (!web.spec) stale('no behavior spec declared', 'List the Playwright behavior spec in realizations.web.spec.');
        else if (!existsSync(join(root, web.spec))) stale(`missing behavior spec ${web.spec}`, 'Write the behavior spec from the contract.');
        else if (!isGreen(green) || !sameRunInputs(green, runInputs(root, name, contract, web.spec)) || green.scope !== digest) {
          stale('no current green verification for this component', `Run sketchbook evidence green ${name}, then accept the proposal if the run passes.`);
        } else if (rankOf(c.status ?? "planned") >= 4) {
          const passing = (green?.passing ?? []).join('\n').toLowerCase();
          const missing = (web.coverage ?? []).filter((t) => !passing.includes(t.toLowerCase()));
          if (!(web.coverage ?? []).length) stale('no coverage declared for stable', 'List the contract behaviors the tests cover in realizations.web.coverage.');          else if (missing.length) stale(`coverage with no passing test: ${missing.join(', ')}`, 'Cover them in the behavior spec and record green again.');
        }
      }
      if (c.status === 'code-only') {
        stale('code-only is a legacy status', 'Record a decision with Target-status beta (the requirements are the same), then set both statuses to beta.');
      }
      if ((contract.realizations as { design?: { status?: string } } | undefined)?.design?.status === 'out-of-scope') {
        stale('the design realization is marked out-of-scope (deprecated mark)', 'Remove the design realization instead; an absent design output authorizes nothing and blocks nothing.');
      }
    }

    if (options.enable) {
      // The switch flips only when no component is left without a decision; on a dry run nothing was proposed.
      const report = await (await import('../../checks/run.mjs')).runChecks(root, { only: ['R1'] });
      const left = report.results.flatMap((r) => r.warnings).filter((w) => /no lifecycle decision yet/.test(w.msg));
      if (left.length) {
        for (const w of left) out(`${w.token ?? ''}: ${w.msg}`);
        return { exitCode: 1, errors: [{ file: 'harness.config.json', msg: 'lifecycle.requireDecisions was not enabled: some components still have no lifecycle decision', fix: dryRun ? 'Run the migration for real first, then sketchbook migrate lifecycle-decisions --enable.' : 'Accept the proposals above (or migrate the remaining components), then run the command again with --enable.' }] };
      }
      if (dryRun) {
        out('Would set lifecycle.requireDecisions in harness.config.json: no component is left without a lifecycle decision.');
        return { changed: [], data: { proposed: [], warnings: warnings.length } };
      }
      config.lifecycle = { ...(config.lifecycle ?? {}), requireDecisions: true };
      await writeFile(join(root, 'harness.config.json'), JSON.stringify(config, null, 2) + '\n');
      lines.push('lifecycle.requireDecisions is on: a missing lifecycle decision is now an error in R1, not a warning.');
    }

    for (const l of lines) out(l);
    if (warnings.length) {
      out('\nNeeds attention:');
      for (const w of warnings) out(`  ${w.token ?? ''}: ${w.msg} — ${w.fix}`);
    }
    const acceptedNext = proposed.length ? 'Review each proposed record in spec/decisions/DECISIONS.md, fill in anything missing, set Status to accepted (and add Approved-by for beta and stable).' : null;
    return {
      changed: dryRun ? [] : [...new Set([...proposed.flatMap((p) => [`spec/decisions/DECISIONS.md`, `spec/components/${p.name}/contract.json`]), ...(options.enable && !dryRun ? ['harness.config.json'] : [])])],
      warnings,
      data: { proposed: proposed.map((p) => p.id), warnings: warnings.length },
      ...(acceptedNext ? { next: `${acceptedNext} Then run sketchbook check.` } : {}),
    };
  },
} satisfies Command<typeof options>;
