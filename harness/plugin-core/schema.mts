import type { ManifestArg, ManifestCommand, ManifestOption } from './manifest.mjs';

export interface ToolInputSchema {
  type?: string | string[];
  enum?: unknown[];
  items?: ToolInputSchema;
  properties?: Record<string, ToolInputSchema>;
  required?: string[];
  additionalProperties?: boolean;
  description?: string;
}

export function commandInputSchema(command: ManifestCommand): ToolInputSchema {
  const properties: Record<string, ToolInputSchema> = {};
  const required: string[] = [];
  const subcommandArg = command.args.find((arg) => arg.name === 'subcommand');

  if (command.subcommands && command.subcommands.length > 0) {
    properties.subcommand = {
      type: 'string',
      enum: command.subcommands.map((s) => s.name),
      description: subcommandArg?.description ?? `Subcommand for ${command.name}.`,
    };
    if (subcommandArg?.required ?? true) required.push('subcommand');
  }

  for (const arg of command.args) {
    if (arg.name === 'subcommand' && command.subcommands?.length) continue;
    properties[arg.name] = argSchema(arg);
    if (arg.required) required.push(arg.name);
  }

  for (const [name, option] of Object.entries(command.options)) {
    properties[name] = optionSchema(option);
  }

  if (command.dryRun) {
    properties.dryRun = {
      type: 'boolean',
      description: 'Preview changes without writing files.',
    };
  }

  return {
    type: 'object',
    properties,
    required,
    additionalProperties: false,
    description: `${command.summary} Usage: ${command.usage}`,
  };
}

function argSchema(arg: ManifestArg): ToolInputSchema {
  if (arg.variadic) {
    return {
      type: 'array',
      items: { type: 'string' },
      description: arg.description,
    };
  }
  return {
    type: 'string',
    description: arg.description,
  };
}

function optionSchema(option: ManifestOption): ToolInputSchema {
  if (option.type === 'boolean') {
    return {
      type: 'boolean',
      description: option.description,
    };
  }
  return {
    type: 'string',
    description: option.value ? `${option.description} (value: ${option.value})` : option.description,
  };
}
