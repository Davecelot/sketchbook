// Engine capabilities manifest for external clients (OpenCode plugin, CI, other editors).
// Returns a versioned JSON description of every command so adapters stay in sync without a hand-written mirror.
import { fileURLToPath } from 'node:url';
import { commands, GROUPS, subcommandsOf } from '../registry.mjs';
import { usage } from '../run.mjs';
import { readJson } from '../../lib/files.mjs';
import { presentation } from '../presentation.mjs';
import type { Command, CommandContext, CommandOption, CommandResult, CommandRisk } from '../types.mjs';

export const AUTOMATION_PROTOCOL_VERSION = '1.0.0';
export const ENVELOPE_VERSION = 1;

export interface ManifestOption {
  type: 'boolean' | 'string';
  description: string;
  value?: string;
  short?: string;
}

export interface ManifestArg {
  name: string;
  required: boolean;
  variadic?: boolean;
  description: string;
}

export interface ManifestSubcommand {
  name: string;
  usage: string;
  summary: string;
  mutates: boolean;
  risk: CommandRisk;
  examples: string[];
}

const RISKS: readonly CommandRisk[] = ['read', 'write', 'delete', 'external-write', 'install', 'upgrade', 'privileged'];
const isRisk = (v: unknown): v is CommandRisk => typeof v === 'string' && (RISKS as readonly string[]).includes(v);
const isPlaceholder = (summary: string): boolean => summary.startsWith('See `sketchbook help');

export interface ManifestCommand {
  name: string;
  group: string;
  summary: string;
  usage: string;
  args: ManifestArg[];
  options: Record<string, ManifestOption>;
  examples: string[];
  mutates: boolean;
  risk: CommandRisk;
  dryRun?: boolean;
  interactiveOnly?: boolean;
  project?: boolean;
  subcommands?: ManifestSubcommand[];
}

export interface CapabilitiesData {
  protocolVersion: string;
  envelopeVersion: number;
  engine: { name: string; version: string };
  groups: Record<string, string>;
  commands: ManifestCommand[];
}

const describeOption = (o: CommandOption): ManifestOption => ({
  type: o.type,
  description: o.description,
  ...(o.value ? { value: o.value } : {}),
  ...(o.short ? { short: o.short } : {}),
});

// Commands may declare a more precise risk. Until they do, use the conservative
// mutation-based default so adapters never have to guess.
const riskOf = (mutates: boolean, risk?: CommandRisk): CommandRisk => risk ?? (mutates ? 'write' : 'read');

// The operation identity external clients use for one invocation: the command,
// or `command/subcommand` for a nested command. Duplicate identities would make
// a tool call ambiguous, so the manifest validation fails loudly instead.
export const operationId = (name: string, subcommand?: string): string => (subcommand ? `${name}/${subcommand}` : name);

// One shared tool input schema per command, mirroring the OpenCode plugin's
// `commandInputSchema` (plugins/opencode/src/server/schema.ts). A declared
// `subcommand` argument is represented by the `subcommand` enum and must not
// also appear as a plain property — that was the nested-commands schema
// collision on `tokens`; keep the skip for every nested command.
export function toolInputSchema(c: Pick<ManifestCommand, 'name' | 'args' | 'options' | 'subcommands' | 'dryRun'>): {
  type: 'object';
  properties: Record<string, unknown>;
  required: string[];
  additionalProperties: false;
} {
  const properties: Record<string, unknown> = {};
  const required: string[] = [];
  const subcommandArg = c.args.find((a) => a.name === 'subcommand');
  if (c.subcommands?.length) {
    properties.subcommand = {
      type: 'string',
      enum: c.subcommands.map((s) => s.name),
      description: subcommandArg?.description ?? `Subcommand for ${c.name}.`,
    };
    if (subcommandArg?.required ?? true) required.push('subcommand');
  }
  for (const a of c.args) {
    if (a.name === 'subcommand' && c.subcommands?.length) continue;
    properties[a.name] = a.variadic
      ? { type: 'array', items: { type: 'string' }, description: a.description }
      : { type: 'string', description: a.description };
    if (a.required) required.push(a.name);
  }
  for (const [name, o] of Object.entries(c.options)) {
    properties[name] = o.type === 'boolean'
      ? { type: 'boolean', description: o.description }
      : { type: 'string', description: o.description, ...(o.value ? { enum: [o.value] } : {}) };
  }
  if (c.dryRun) properties.dryRun = { type: 'boolean', description: 'Preview changes without writing files.' };
  return { type: 'object', properties, required, additionalProperties: false };
}

// Fail loudly instead of handing adapters an ambiguous or incomplete manifest.
// Exported for the harness tests, which also pin the bundled baseline to this.
export function validate(data: CapabilitiesData): void {
  const fail = (msg: string): never => { throw new Error(`capabilities manifest: ${msg}`); };
  const seen = new Set<string>();
  for (const c of data.commands) {
    if (seen.has(operationId(c.name))) fail(`duplicate command ${c.name}`);
    seen.add(operationId(c.name));
    if (!c.summary || !c.usage) fail(`${c.name} needs a summary and usage`);
    if (!(c.group in data.groups)) fail(`${c.name} has unknown group ${c.group}`);
    if (typeof c.mutates !== 'boolean') fail(`${c.name} needs a boolean mutates`);
    if (!isRisk(c.risk)) fail(`${c.name} has unknown risk ${String(c.risk)}`);
    if (c.mutates && c.risk === 'read') fail(`${c.name} mutates but is classified read`);
    if (!c.mutates && c.risk !== 'read') fail(`${c.name} is read-only but classified ${c.risk}`);
    if (!Array.isArray(c.args) || c.args.some((a) => !a.name || !a.description || typeof a.required !== 'boolean')) {
      fail(`${c.name} args need name, required and description`);
    }
    if (!c.examples.length) fail(`${c.name} needs at least one example`);
    for (const [k, o] of Object.entries(c.options)) {
      if (!o.description) fail(`${c.name} option --${k} needs a description`);
    }
    const subs = new Set<string>();
    for (const s of c.subcommands ?? []) {
      if (subs.has(operationId(c.name, s.name))) fail(`duplicate subcommand ${c.name} ${s.name}`);
      subs.add(operationId(c.name, s.name));
      if (!s.summary || isPlaceholder(s.summary)) fail(`${c.name}/${s.name} needs a real summary`);
      if (!s.usage || !s.usage.startsWith(`sketchbook ${c.name} `)) fail(`${c.name}/${s.name} usage must start with "sketchbook ${c.name} "`);
      if (typeof s.mutates !== 'boolean') fail(`${c.name}/${s.name} needs a boolean mutates`);
      if (!isRisk(s.risk)) fail(`${c.name}/${s.name} has unknown risk ${String(s.risk)}`);
      if (s.mutates && s.risk === 'read') fail(`${c.name}/${s.name} mutates but is classified read`);
      if (!s.mutates && s.risk !== 'read') fail(`${c.name}/${s.name} is read-only but classified ${s.risk}`);
      if (!s.examples.length) fail(`${c.name}/${s.name} needs at least one example`);
    }
  }
}

const describeCommand = (c: Command): ManifestCommand => {
  const base: ManifestCommand = {
    name: c.name,
    group: c.group,
    summary: c.summary,
    usage: usage(c),
    args: c.args.map((a) => ({ name: a.name, required: a.required, variadic: a.variadic, description: a.description })),
    options: Object.fromEntries(Object.entries(c.options).map(([k, o]) => [k, describeOption(o)])),
    examples: c.examples,
    mutates: c.mutates,
    risk: riskOf(c.mutates, c.risk),
    ...(c.dryRun ? { dryRun: true } : {}),
    ...(c.interactiveOnly ? { interactiveOnly: true } : {}),
    ...(c.project === false ? { project: false } : {}),
  };
  if (!c.subcommands) return base;
  return {
    ...base,
    subcommands: subcommandsOf(c).map((s) => ({
      name: s.name,
      usage: s.usage,
      summary: s.summary,
      mutates: s.mutates,
      risk: riskOf(s.mutates, s.risk),
      examples: s.examples,
    })),
  };
};

export default {
  name: 'capabilities',
  group: 'meta',
  summary: 'List the engine version, automation protocol, and a structured manifest of every command.',
  args: [],
  options: {},
  examples: ['sketchbook capabilities', 'sketchbook capabilities --json'],
  mutates: false,
  project: false,
  dryRun: false,
  async run({ out, human }: Pick<CommandContext, 'root' | 'args' | 'options' | 'json' | 'out' | 'human' | 'details'>): Promise<CommandResult> {
    const pkg = readJson<{ name: string; version: string }>(fileURLToPath(new URL('../../../package.json', import.meta.url)));
    const data: CapabilitiesData = {
      protocolVersion: AUTOMATION_PROTOCOL_VERSION,
      envelopeVersion: ENVELOPE_VERSION,
      engine: { name: pkg.name, version: pkg.version },
      groups: GROUPS,
      commands: (await commands()).map(describeCommand),
    };
    validate(data);
    if (human) {
      const ui = presentation(true);
      out(`${ui.section('Engine')}\n  ${data.engine.name}@${data.engine.version}\n  Protocol ${data.protocolVersion} · Envelope ${data.envelopeVersion}\n`);
      out(`${ui.section('Commands')}\n  ${data.commands.length} commands\n  Use --json for the full manifest.`);
    } else {
      out(`Engine: ${data.engine.name} ${data.engine.version}`);
      out(`Protocol: ${data.protocolVersion} (envelope ${data.envelopeVersion})`);
      out(`Commands: ${data.commands.length}`);
    }
    return { data };
  },
} satisfies Command;
