// Dispatcher over the command registry. Every command answers --json with one envelope
//   { ok, command, changed[], warnings[], errors[{file, msg, fix}], next, data? }
// and exits 0 (ok), 1 (failed) or 2 (ok with flags, e.g. overrides). Human output is unchanged per command.
import { parseArgs } from 'node:util';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { commands, find } from './registry.mjs';
import { presentation } from './presentation.mjs';
import { errorMessage, show } from '../lib/files.mjs';
import { changedBetween, changedOnCopy, snapshot } from '../lib/measure.mjs';
import type { CheckIssue } from '../checks/types.mjs';
import type { ChecksSummary, Command, CommandResult, Envelope, EnvelopeIssue, IssueLike, OptionValues } from './types.mjs';

const HARNESS = fileURLToPath(new URL('../', import.meta.url));

export const GLOBAL_OPTIONS = {
  json: { type: 'boolean', description: 'Print a structured JSON result' },
  'dry-run': { type: 'boolean', description: 'Preview file changes on supported commands' },
  help: { type: 'boolean', description: 'Show help for the command' },
  details: { type: 'boolean', description: 'Show the full terminal output' },
} as const;

const asError = (e: IssueLike): EnvelopeIssue => ({ file: e.file ?? null, msg: e.msg ?? show(e), fix: e.fix ?? null, ...(e.token ? { token: e.token } : {}), ...(e.id ? { check: e.id } : {}) });

// Runs the deterministic checks after a mutating command: in-process for --json, with live output otherwise.
async function checks(root: string, json: boolean): Promise<ChecksSummary> {
  if (!json) return { exitCode: spawnSync('node', [join(HARNESS, 'checks/run.mjs')], { stdio: 'inherit', cwd: root }).status ?? 1, errors: [], warnings: [] };
  const report = await (await import('../checks/run.mjs')).runChecks(root);
  const flat = (k: 'errors' | 'warnings') => report.results.flatMap((r) => r[k].map((e: CheckIssue) => asError({ ...e, id: r.id })));
  return { exitCode: report.exitCode, errors: flat('errors'), warnings: flat('warnings'), overrides: report.overrides };
}

export interface DispatchIO {
  root?: string;
  expectedHarnessPlan?: string;
  stdout?: (s: string) => unknown;
  stderr?: (s: string) => unknown;
  human?: boolean;
  result?: (envelope: Envelope) => void;
}

// Commands retain their project-root working-directory contract. Only suggest an ancestor;
// silently changing root would reinterpret file arguments and could write to the wrong project.
function ancestorProject(start: string): string | null {
  let dir = dirname(resolve(start));
  for (;;) {
    if (existsSync(join(dir, 'harness.config.json'))) return dir;
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

export async function dispatch(argv: string[], { root = process.cwd(), stdout = (s) => process.stdout.write(s), stderr = (s) => process.stderr.write(s), human = Boolean(process.stdout.isTTY), result, expectedHarnessPlan }: DispatchIO = {}): Promise<number> {
  let [name, ...rest] = argv;
  const json = argv.includes('--json');
  if (name === '--version' || name === '-v') name = 'version';
  if (!name || name === '--help' || name === '-h' || (name === '--json' && rest.length === 0)) { name = 'help'; rest = [...(json ? ['--json'] : []), ...(argv.includes('--details') ? ['--details'] : [])]; }
  const ui = presentation(human && !json);
  const errorUi = presentation(ui.enabled, ui.enabled && Boolean(process.stderr.isTTY) && !('NO_COLOR' in process.env));
  const out = (line = '') => { if (!json) stdout((ui.enabled ? ui.line(line) : line) + '\n'); };
  if (ui.enabled) stdout(ui.header(name));
  const finish = (cmdName: string, r: CommandResult): number => {
    const errors = (r.errors ?? []).map(asError);
    const exitCode = r.exitCode ?? (errors.length ? 1 : 0);
    // Exit 2 can be a passing check with overrides or an evidence blocker. Only the former has no errors.
    const ok = errors.length === 0 && (exitCode === 0 || exitCode === 2);
    const envelope: Envelope = { ok, command: cmdName, changed: r.changed ?? [], warnings: (r.warnings ?? []).map((w) => (typeof w === 'string' ? w : asError(w))), errors, next: r.next ?? null, ...(r.data !== undefined ? { data: r.data } : {}) };
    result?.(envelope);
    if (json) stdout(JSON.stringify(envelope, null, 2) + '\n');
    else {
      for (const e of errors) stderr(ui.enabled ? errorUi.error(e.msg, e.fix, e.file) : `${e.msg}${e.fix ? `\n  fix: ${e.fix}` : ''}\n`);
      // The next step belongs to human output too; commands return it once in the envelope.
      if (envelope.next) out(`Next: ${envelope.next}`);
    }
    return exitCode;
  };
  const fail = (cmdName: string, msg: string, fix: string, file: string | null = null) => finish(cmdName, { errors: [{ file, msg, fix }], exitCode: 1 });

  const cmd = await find(name);
  if (!cmd) return fail(name, ui.enabled ? `Unknown command "${name}".` : `Unknown command "${name}". Commands: ${(await commands()).map((c) => c.name).join(', ')}.`, 'Run sketchbook help to list commands.');
  // Commands that take CSS variables as arguments (--sb-color-primary) keep them as positionals, not options.
  const known = new Set([...Object.keys(GLOBAL_OPTIONS), ...Object.keys(cmd.options)]);
  const MARK = '\u0000';
  if (cmd.cssVarArgs) rest = rest.map((a) => (/^--[a-z0-9]+-[a-z0-9-]+$/i.test(a) && !known.has(a.slice(2)) ? MARK + a : a));
  const config = { ...GLOBAL_OPTIONS, ...cmd.options };
  let parsed;
  try {
    parsed = parseArgs({ args: rest, options: config, allowPositionals: true, strict: true, tokens: true });
  } catch (e) {
    return fail(name, errorMessage(e), `Run sketchbook help ${name}.`);
  }
  const values: OptionValues = parsed.values;
  const positionals = parsed.positionals.map((p) => (p.startsWith(MARK) ? p.slice(1) : p));
  if (values.help) return finish(name, await (await find('help'))!.run({ root, args: [name, ...positionals.slice(0, 1)], options: {}, json, out, human: ui.enabled, details: Boolean(values.details), dryRun: false, checks: () => Promise.resolve({ exitCode: 0, errors: [], warnings: [] }) }));
  for (const [option, { repeatFix }] of Object.entries(cmd.options)) {
    if (repeatFix && parsed.tokens.filter((token) => token.kind === 'option' && token.name === option).length > 1) {
      return fail(name, `Pass --${option} once.`, repeatFix);
    }
  }
  if (cmd.project !== false && !existsSync(join(root, 'harness.config.json'))) {
    const ancestor = ancestorProject(root);
    return fail(name, `Not a Sketchbook project (no harness.config.json in ${root}).`, ancestor
      ? `Change directory to ${ancestor} and run the command again. Sketchbook resolves file paths from the project root.`
      : 'sketchbook init (in an empty folder, or --dir <new folder>) creates one; or cd into your design-system folder.');
  }
  if (values['dry-run'] && !cmd.dryRun) return fail(name, `${name} does not support --dry-run.`, `Run sketchbook help ${name}.`);
  const required = cmd.args.filter((a) => a.required).length;
  if (positionals.length < required) return fail(name, `Usage: ${usage(cmd)}`, `Run sketchbook help ${name}.`);
  if (cmd.name === 'version' && positionals.length) return fail(name, `Usage: ${usage(cmd)}`, `Run sketchbook help ${name}.`);
  try {
    const dryRun = Boolean(values['dry-run']);
    // changed[] is measured, not declared, so a preview lists what the real run writes, regeneration included.
    // init stages its own project; outside a project there is nothing to measure.
    const measured = cmd.mutates && cmd.name !== 'init' && existsSync(join(root, 'harness.config.json'));
    const ctx = { root, expectedHarnessPlan, args: positionals, options: values, json, dryRun, human: ui.enabled, details: Boolean(values.details), out, checks: () => checks(root, json) };
    if (!measured) return finish(name, await cmd.run(ctx));
    if (!dryRun) {
      const before = snapshot(root);
      const r = await cmd.run(ctx);
      // A refused command wrote nothing; what changed meanwhile was someone else's edit.
      return finish(name, r.errors?.length ? r : { ...r, changed: changedBetween(before, snapshot(root)) });
    }
    const r = await cmd.run(ctx);
    if (r.errors?.length) return finish(name, r);
    try {
      const changed = await changedOnCopy(root, async (copy) => {
        const real = await cmd.run({ ...ctx, root: copy, json: true, dryRun: false, human: false, details: false, out: () => {}, checks: () => Promise.resolve({ exitCode: 0, errors: [], warnings: [] }) });
        if (real.errors?.length) throw new Error(real.errors[0]?.msg ?? 'the command reported an error');
      });
      const also = changed.filter((file) => !(r.changed ?? []).includes(file));
      if (also.length) out(`It also rebuilds:\n  ${also.join('\n  ')}`);
      return finish(name, { ...r, changed });
    } catch (e) {
      return finish(name, { ...r, warnings: [...(r.warnings ?? []), { file: null, msg: `The file list is the command's own estimate: a trial run on a copy of the project failed (${errorMessage(e)}).`, fix: null }] });
    }
  } catch (e) {
    return fail(name, errorMessage(e), fixOf(e) ?? `Run sketchbook help ${name}.`);
  }
}

// Commands throw Object.assign(new Error(msg), { fix }) to name the fix.
const fixOf = (e: unknown): string | undefined => (typeof e === 'object' && e !== null && 'fix' in e && typeof e.fix === 'string' ? e.fix : undefined);

export function usage(cmd: Pick<Command, 'name' | 'args' | 'options' | 'dryRun' | 'interactiveOnly'>): string {
  const args = cmd.args.map((a) => (a.required ? `<${a.name}${a.variadic ? '...' : ''}>` : `[${a.name}${a.variadic ? '...' : ''}]`));
  const opts = Object.entries(cmd.options).map(([k, o]) => (o.type === 'boolean' ? `[--${k}]` : `[--${k} <${o.value ?? 'value'}>]`));
  return ['sketchbook', cmd.name, ...args, ...opts, ...(cmd.dryRun ? ['[--dry-run]'] : []), ...(cmd.interactiveOnly ? [] : ['[--json]'])].join(' ');
}
