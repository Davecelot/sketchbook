// docs/cli.md, generated from the command registry (npm run build:cli-docs; check G1 keeps it fresh).
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { commands, GROUPS, subcommandsOf } from './registry.mjs';
import { usage, GLOBAL_OPTIONS } from './run.mjs';
import { isMain } from '../lib/files.mjs';
import { cell, mdTable } from '../lib/doc-regions.mjs';

// Summaries are written plain for the terminal; the Markdown reference code-formats literal flags.
const codeFlags = (s: string): string => s.replace(/(?<!`)(\--[a-z][a-z-]*)\b/g, '`$1`');

export async function cliDocs(): Promise<string> {
  const all = await commands();
  const lines = [
    '# sketchbook CLI',
    '',
    '<!-- GENERATED from harness/cli/commands by npm run build:cli-docs. Do not edit; change the command module. -->',
    '',
    'Use the Sketchbook CLI to set up your project, change its sources, and verify the outputs. Run `sketchbook help <command> --details` for the full terminal reference.',
    '',
    '## Conventions',
    '',
    '- Run `sketchbook` in a terminal to choose a group and command. Commands that change files show a preview where supported. Type `y` and press Enter to confirm, or press Enter to cancel. Without an interactive terminal, bare `sketchbook` prints help.',
    '- Run `sketchbook harness` in a terminal to preview the recommended skills or pick individual items. Without an interactive terminal, it lists the catalog instead.',
    '- `--details` shows full human-readable output where a terminal view is abbreviated.',
    '- `--json` prints one envelope: `{ ok, command, changed[], warnings[], errors[{file, msg, fix}], next, data? }`. Workspace requires an interactive terminal; use `sketchbook status --json` or `sketchbook check --json` for scripts.',
    '- Exit codes: 0 ok, 1 failed, 2 ok with flags (for example overrides kept in spec/tokens/overrides.json).',
    '- Use `--dry-run` on commands marked as supporting it to review the paths and values that would change. In a project, `changed[]` is measured: a real run lists the files whose content changed, and a dry run lists the files the same command changes in a trial run on a temporary copy of the project, rebuilt outputs included.',
    '- Conventions (one registry, introspect before mutate, JSON envelope) are adapted from CLI-Anything (HKUDS, Apache-2.0, https://github.com/HKUDS/CLI-Anything); no code is used.',
    '',
    '| Global option | Meaning |',
    '| --- | --- |',
    ...Object.entries(GLOBAL_OPTIONS).map(([k, o]) => `| \`--${k}\` | ${o.description} |`),
    '',
  ];
  for (const [g, label] of Object.entries(GROUPS)) {
    const list = all.filter((c) => c.group === g);
    if (!list.length) continue;
    lines.push(`## ${label}`, '');
    for (const c of list) {
      lines.push(`### ${c.name}`, '', codeFlags(c.summary), '', '```', usage(c), '```', '', `${c.mutates ? 'Changes files' : 'Read-only'}${c.dryRun ? '; supports `--dry-run`' : ''}.`, '');
      const args = mdTable(['Argument', 'Meaning'], c.args.map((a) => [`\`${a.name}\`${a.required ? '' : ' (optional)'}`, a.description]));
      if (args) lines.push(args, '');
      const options = mdTable(['Option', 'Meaning'], Object.entries(c.options).map(([k, o]) => [`\`--${k}\``, o.description]));
      if (options) lines.push(options, '');
      if (c.subcommands) {
        const subs = subcommandsOf(c);
        lines.push('| Subcommand | What it does |', '| --- | --- |', ...subs.map((sc) => `| \`${sc.usage.replace(/\|/g, '\\|')}\` | ${cell(codeFlags(sc.summary))}${sc.mutates ? '' : ' Read-only.'} |`), '');
        lines.push('Examples:', '', ...[...c.examples, ...subs.flatMap((sc) => sc.examples)].filter((e, i, a) => a.indexOf(e) === i).map((e) => `- \`${e}\``), '');
        continue;
      }
      lines.push('Examples:', '', ...c.examples.map((e) => `- \`${e}\``), '');
    }
  }
  return lines.join('\n');
}

if (isMain(import.meta.url)) {
  writeFileSync(fileURLToPath(new URL('../../docs/cli.md', import.meta.url)), await cliDocs());
  console.log('docs/cli.md written from the command registry');
}
