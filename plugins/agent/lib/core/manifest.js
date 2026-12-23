export const AUTOMATION_PROTOCOL_VERSION = '1.0.0';
export const ENVELOPE_VERSION = 1;
export const COMMAND_RISKS = [
    'read',
    'write',
    'delete',
    'external-write',
    'install',
    'upgrade',
    'privileged',
];
export class CompatibilityError extends Error {
    code = 'SKETCHBOOK_INCOMPATIBLE_MANIFEST';
}
const fail = (message) => {
    throw new CompatibilityError(message);
};
const object = (value, message) => value && typeof value === 'object' && !Array.isArray(value)
    ? value
    : fail(message);
const string = (value, message) => typeof value === 'string' && value ? value : fail(message);
const boolean = (value, message) => typeof value === 'boolean' ? value : fail(message);
const array = (value, message) => Array.isArray(value) ? value : fail(message);
function validateArg(value, context) {
    const arg = object(value, `${context} must be an object`);
    return {
        name: string(arg.name, `${context}.name must be a non-empty string`),
        required: boolean(arg.required, `${context}.required must be a boolean`),
        description: string(arg.description, `${context}.description must be a non-empty string`),
        ...(arg.variadic === undefined ? {} : { variadic: boolean(arg.variadic, `${context}.variadic must be a boolean`) }),
    };
}
function validateOption(value, context) {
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
function validateRisk(value, context) {
    if (value === undefined)
        return undefined;
    if (typeof value !== 'string' || !COMMAND_RISKS.includes(value)) {
        return fail(`${context}.risk must be one of ${COMMAND_RISKS.join(', ')}`);
    }
    return value;
}
function validateSubcommand(value, context) {
    const subcommand = object(value, `${context} must be an object`);
    return {
        name: string(subcommand.name, `${context}.name must be a non-empty string`),
        usage: string(subcommand.usage, `${context}.usage must be a non-empty string`),
        summary: string(subcommand.summary, `${context}.summary must be a non-empty string`),
        mutates: boolean(subcommand.mutates, `${context}.mutates must be a boolean`),
        risk: validateRisk(subcommand.risk, context),
        examples: array(subcommand.examples, `${context}.examples must be an array`),
    };
}
function validateCommand(value, context) {
    const command = object(value, `${context} must be an object`);
    const name = string(command.name, `${context}.name must be a non-empty string`);
    const options = object(command.options, `${context}.options must be an object`);
    const subcommands = command.subcommands === undefined
        ? undefined
        : array(command.subcommands, `${context}.subcommands must be an array`).map((subcommand, index) => validateSubcommand(subcommand, `${context}.subcommands[${index}]`));
    return {
        name,
        group: string(command.group, `${context}.group must be a non-empty string`),
        summary: string(command.summary, `${context}.summary must be a non-empty string`),
        usage: string(command.usage, `${context}.usage must be a non-empty string`),
        args: array(command.args, `${context}.args must be an array`).map((arg, index) => validateArg(arg, `${context}.args[${index}]`)),
        options: Object.fromEntries(Object.entries(options).map(([key, option]) => [
            key,
            validateOption(option, `${context}.options.${key}`),
        ])),
        examples: array(command.examples, `${context}.examples must be an array`),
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
const shown = (value) => typeof value === 'string' || typeof value === 'number' ? String(value) : 'missing';
export function validateManifest(value) {
    const manifest = object(value, 'capabilities manifest must be an object');
    if (manifest.protocolVersion !== AUTOMATION_PROTOCOL_VERSION) {
        throw new CompatibilityError(`unsupported automation protocol version ${shown(manifest.protocolVersion)}; expected ${AUTOMATION_PROTOCOL_VERSION}`);
    }
    if (manifest.envelopeVersion !== ENVELOPE_VERSION) {
        throw new CompatibilityError(`unsupported envelope version ${shown(manifest.envelopeVersion)}; expected ${ENVELOPE_VERSION}`);
    }
    const engine = object(manifest.engine, 'manifest.engine must be an object');
    const engineName = string(engine.name, 'manifest.engine.name must be a non-empty string');
    const engineVersion = string(engine.version, 'manifest.engine.version must be a non-empty string');
    if (!engineName || !engineVersion) {
        throw new CompatibilityError('manifest missing engine name or version');
    }
    const groups = object(manifest.groups, 'manifest.groups must be an object');
    const commands = array(manifest.commands, 'manifest.commands must be an array').map((command, index) => validateCommand(command, `manifest.commands[${index}]`));
    const names = new Set();
    for (const command of commands) {
        if (names.has(command.name)) {
            throw new CompatibilityError(`manifest has duplicate command ${command.name}`);
        }
        names.add(command.name);
        if (!(command.group in groups)) {
            throw new CompatibilityError(`command ${command.name} has unknown group ${command.group}`);
        }
        const subcommandNames = new Set();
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
        groups: groups,
        commands,
    };
}
export function operationMutates(command, subcommand) {
    const selected = subcommand ? command.subcommands?.find((s) => s.name === subcommand) : undefined;
    return selected?.mutates ?? command.mutates;
}
export function findCommand(manifest, command, subcommand) {
    const found = manifest.commands.find((c) => c.name === command);
    if (!found) {
        throw new Error(`Sketchbook engine has no command named ${command}.`);
    }
    if (subcommand && !found.subcommands?.some((s) => s.name === subcommand)) {
        throw new Error(`Sketchbook ${command} has no subcommand named ${subcommand}.`);
    }
    return found;
}
export function allowedFlags(command) {
    const flags = new Set(['json']);
    if (command.dryRun)
        flags.add('dry-run');
    for (const name of Object.keys(command.options))
        flags.add(name);
    return flags;
}
