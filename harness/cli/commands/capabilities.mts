// Engine capabilities manifest for external clients (OpenCode plugin, CI, other editors).
// Returns a versioned JSON description of every command so adapters stay in sync without a hand-written mirror.
import { fileURLToPath } from 'node:url';
import { commands, GROUPS, subcommandsOf } from '../registry.mjs';
import { usage, GLOBAL_OPTIONS } from '../run.mjs';
import { readJson } from '../../lib/files.mjs';
import { presentation } from '../presentation.mjs';
import type { Command, CommandContext, CommandOption, CommandRisk } from '../types.mjs';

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
  run({ out, human }: Pick<CommandContext, 'root' | 'args' | 'options' | 'json' | 'out' | 'human' | 'details'>) {
    const pkg = readJson<{ name: string; version: string }>(fileURLToPath(new URL('../../../package.json', import.meta.url)));
    const data: CapabilitiesData = {
      protocolVersion: AUTOMATION_PROTOCOL_VERSION,
      envelopeVersion: ENVELOPE_VERSION,
      engine: { name: pkg.name, version: pkg.version },
      groups: GROUPS,
      commands: commands().map(describeCommand),
    };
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
