export type CommandRisk =
  | 'read'
  | 'write'
  | 'delete'
  | 'external-write'
  | 'install'
  | 'upgrade'
  | 'privileged';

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
  risk?: CommandRisk;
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
  risk?: CommandRisk;
  dryRun?: boolean;
  interactiveOnly?: boolean;
  project?: boolean;
  subcommands?: ManifestSubcommand[];
}

export interface CapabilitiesManifest {
  protocolVersion: string;
  envelopeVersion: number;
  engine: { name: string; version: string };
  groups: Record<string, string>;
  commands: ManifestCommand[];
}

export const AUTOMATION_PROTOCOL_VERSION = '1.0.0';
export const ENVELOPE_VERSION = 1;
export const COMMAND_RISKS: readonly CommandRisk[] = [
  'read',
  'write',
  'delete',
  'external-write',
  'install',
  'upgrade',
  'privileged',
] as const;

export class CompatibilityError extends Error {
  readonly code = 'SKETCHBOOK_INCOMPATIBLE_MANIFEST';
}

const fail = (message: string): never => {
  throw new CompatibilityError(message);
};

const object = (value: unknown, message: string): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : fail(message);

const string = (value: unknown, message: string): string =>
  typeof value === 'string' && value ? value : fail(message);

const boolean = (value: unknown, message: string): boolean =>
  typeof value === 'boolean' ? value : fail(message);

const array = (value: unknown, message: string): unknown[] =>
  Array.isArray(value) ? value : fail(message);

function validateArg(value: unknown, context: string): ManifestArg {
  const arg = object(value, `${context} must be an object`);
  return {
    name: string(arg.name, `${context}.name must be a non-empty string`),
    required: boolean(arg.required, `${context}.required must be a boolean`),
    description: string(arg.description, `${context}.description must be a non-empty string`),
    ...(arg.variadic === undefined ? {} : { variadic: boolean(arg.variadic, `${context}.variadic must be a boolean`) }),
  };
}

function validateOption(value: unknown, context: string): ManifestOption {
  const option = object(value, `${context} must be an object`);
  const type = option.type === 'boolean' || option.type === 'string'
    ? option.type
    : fail(`${context}.type must be "boolean" or "string"`);
  return {
    type,
    description: string(option.description, `${context}.description must be a non-empty string`),
    ...(option.value === undefined ? {} : { value: string(option.value, `${context}.value must be a non-empty string`) }),
    ...(option.short === undefined ? {} : { short: string(option.short, `${context}.short must be a non-empty string`) }),
  };
}

function validateRisk(value: unknown, context: string): CommandRisk | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string' || !COMMAND_RISKS.includes(value as CommandRisk)) {
    return fail(`${context}.risk must be one of ${COMMAND_RISKS.join(', ')}`);
  }
  return value as CommandRisk;
}

function validateSubcommand(value: unknown, context: string): ManifestSubcommand {
  const subcommand = object(value, `${context} must be an object`);
  return {
    name: string(subcommand.name, `${context}.name must be a non-empty string`),
    usage: string(subcommand.usage, `${context}.usage must be a non-empty string`),
    summary: string(subcommand.summary, `${context}.summary must be a non-empty string`),
    mutates: boolean(subcommand.mutates, `${context}.mutates must be a boolean`),
    risk: validateRisk(subcommand.risk, context),
    examples: array(subcommand.examples, `${context}.examples must be an array`) as string[],
  };
}

function validateCommand(value: unknown, context: string): ManifestCommand {
  const command = object(value, `${context} must be an object`);
  const name = string(command.name, `${context}.name must be a non-empty string`);
  const options = object(command.options, `${context}.options must be an object`);
  const subcommands = command.subcommands === undefined
    ? undefined
    : array(command.subcommands, `${context}.subcommands must be an array`).map((subcommand, index) =>
        validateSubcommand(subcommand, `${context}.subcommands[${index}]`),
      );

  return {
    name,
    group: string(command.group, `${context}.group must be a non-empty string`),
    summary: string(command.summary, `${context}.summary must be a non-empty string`),
    usage: string(command.usage, `${context}.usage must be a non-empty string`),
    args: array(command.args, `${context}.args must be an array`).map((arg, index) =>
      validateArg(arg, `${context}.args[${index}]`),
    ),
    options: Object.fromEntries(Object.entries(options).map(([key, option]) => [
      key,
      validateOption(option, `${context}.options.${key}`),
    ])),
    examples: array(command.examples, `${context}.examples must be an array`) as string[],
    mutates: boolean(command.mutates, `${context}.mutates must be a boolean`),
    risk: validateRisk(command.risk, context),
    ...(command.dryRun === undefined ? {} : { dryRun: boolean(command.dryRun, `${context}.dryRun must be a boolean`) }),
    ...(command.interactiveOnly === undefined
      ? {}
      : { interactiveOnly: boolean(command.interactiveOnly, `${context}.interactiveOnly must be a boolean`) }),
    ...(command.project === undefined ? {} : { project: boolean(command.project, `${context}.project must be a boolean`) }),
    ...(subcommands ? { subcommands } : {}),
  };
}

const shown = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number' ? String(value) : 'missing';

export function validateManifest(value: unknown): CapabilitiesManifest {
  const manifest = object(value, 'capabilities manifest must be an object');
  if (manifest.protocolVersion !== AUTOMATION_PROTOCOL_VERSION) {
    throw new CompatibilityError(
      `unsupported automation protocol version ${shown(manifest.protocolVersion)}; expected ${AUTOMATION_PROTOCOL_VERSION}`,
    );
  }
  if (manifest.envelopeVersion !== ENVELOPE_VERSION) {
    throw new CompatibilityError(
      `unsupported envelope version ${shown(manifest.envelopeVersion)}; expected ${ENVELOPE_VERSION}`,
    );
  }
  const engine = object(manifest.engine, 'manifest.engine must be an object');
  const engineName = string(engine.name, 'manifest.engine.name must be a non-empty string');
  const engineVersion = string(engine.version, 'manifest.engine.version must be a non-empty string');
  if (!engineName || !engineVersion) {
    throw new CompatibilityError('manifest missing engine name or version');
  }
  const groups = object(manifest.groups, 'manifest.groups must be an object');
  const commands = array(manifest.commands, 'manifest.commands must be an array').map((command, index) =>
    validateCommand(command, `manifest.commands[${index}]`),
  );

  const names = new Set<string>();
  for (const command of commands) {
    if (names.has(command.name)) {
      throw new CompatibilityError(`manifest has duplicate command ${command.name}`);
    }
    names.add(command.name);
    if (!(command.group in groups)) {
      throw new CompatibilityError(`command ${command.name} has unknown group ${command.group}`);
    }
    const subcommandNames = new Set<string>();
    for (const subcommand of command.subcommands ?? []) {
      if (subcommandNames.has(subcommand.name)) {
        throw new CompatibilityError(`command ${command.name} has duplicate subcommand ${subcommand.name}`);
      }
      subcommandNames.add(subcommand.name);
    }
  }

  return {
    protocolVersion: manifest.protocolVersion,
    envelopeVersion: manifest.envelopeVersion,
    engine: { name: engineName, version: engineVersion },
    groups: groups as CapabilitiesManifest['groups'],
    commands,
  };
}

export function operationMutates(command: ManifestCommand, subcommand?: string): boolean {
  const selected = subcommand ? command.subcommands?.find((s) => s.name === subcommand) : undefined;
  return selected?.mutates ?? command.mutates;
}

export function findCommand(
  manifest: CapabilitiesManifest,
  command: string,
  subcommand?: string,
): ManifestCommand {
  const found = manifest.commands.find((c) => c.name === command);
  if (!found) {
    throw new Error(`Sketchbook engine has no command named ${command}.`);
  }
  if (subcommand && !found.subcommands?.some((s) => s.name === subcommand)) {
    throw new Error(`Sketchbook ${command} has no subcommand named ${subcommand}.`);
  }
  return found;
}

export function allowedFlags(command: ManifestCommand): Set<string> {
  const flags = new Set<string>(['json']);
  if (command.dryRun) flags.add('dry-run');
  for (const name of Object.keys(command.options)) flags.add(name);
  return flags;
}
