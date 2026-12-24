import { isAbsolute } from 'node:path';
import { isProtectedPath } from '../../../../harness/plugin-core/guards.mjs';
import { PathEscapeError, resolveInside } from '../../../../harness/plugin-core/paths.mjs';
import { COMPONENT_NAME } from '../shared/component-name.js';

export const READ_COMMANDS = ['status', 'doctor', 'check', 'list', 'measure', 'audit-css', 'audit-page', 'tokens'] as const;
export const WRITE_COMMANDS = ['generate', 'add'] as const;
export const ALLOWED_COMMANDS = [...READ_COMMANDS, ...WRITE_COMMANDS] as const;

const READ = new Set<string>(READ_COMMANDS);
const WRITE = new Set<string>(WRITE_COMMANDS);
const REJECTED = new Set(['approve', 'remove', 'upgrade', 'publish', 'git', 'init', 'propagate', 'prefix', 'swap', 'promote', 'migrate']);

const TOKEN_READ = new Set(['presets', 'diff', 'impact']);
const SAFE_FLAGS: Record<string, Set<string>> = {
  status: new Set(),
  doctor: new Set(),
  check: new Set(['--only', '--verbose', '--maintainer']),
  list: new Set(['--installed', '--available']),
  measure: new Set(['--width', '--theme']),
  'audit-css': new Set(),
  'audit-page': new Set(),
  tokens: new Set(['--against', '--css-var', '--verbose']),
  generate: new Set(),
  add: new Set(['--blank']),
};

export interface ParsedCommand {
  command: string;
  args: string[];
  options: Record<string, string | boolean>;
  readOnly: boolean;
  write: boolean;
}

export class CommandRejectedError extends Error {
  readonly status = 400;
  constructor(message: string) {
    super(message);
  }
}

const FLAG = /^--[a-z][a-z0-9-]*(?:=.*)?$/;
const NAME = COMPONENT_NAME;
const TOKEN_PATH = /^[A-Za-z0-9._-]+$/;
const CHECK_IDS = /^[A-Z][0-9](?:,[A-Z][0-9])*$/;

function reject(message: string): never {
  throw new CommandRejectedError(message);
}

function insidePath(root: string, value: string): string {
  if (!value || value.includes('\0') || isAbsolute(value) || value.split(/[\\/]/).includes('..')) {
    reject(`Path is not allowed: ${value}`);
  }
  try {
    return resolveInside(root, value);
  } catch (error) {
    if (error instanceof PathEscapeError) reject(`Path escapes the workspace: ${value}`);
    throw error;
  }
}

export function parseStudioCommand(root: string, input: { command?: unknown; args?: unknown; options?: unknown }): ParsedCommand {
  const command = typeof input.command === 'string' ? input.command : '';
  if (!command) reject('A command name is required.');
  if (REJECTED.has(command) || command.includes('/') || command.includes('\\') || command.includes(' ')) {
    reject(`Command "${command}" is not allowed in Studio.`);
  }
  if (!READ.has(command) && !WRITE.has(command)) reject(`Command "${command}" is not allowed in Studio.`);

  const rawArgs = Array.isArray(input.args) ? input.args : [];
  const args: string[] = [];
  for (const item of rawArgs) {
    if (typeof item !== 'string') reject('Command arguments must be strings.');
    if (item.startsWith('-') || item.includes('\0')) reject(`Argument "${item}" is not allowed.`);
    args.push(item);
  }

  const options: Record<string, string | boolean> = {};
  const rawOptions = input.options && typeof input.options === 'object' && !Array.isArray(input.options) ? (input.options as Record<string, unknown>) : {};
  const allowedFlags = SAFE_FLAGS[command] ?? new Set<string>();
  for (const [key, value] of Object.entries(rawOptions)) {
    if (key.includes('=')) reject(`Flag ${key} is not allowed.`);
    const flag = key.startsWith('--') ? key : `--${key}`;
    if (!FLAG.test(flag) || flag.includes('=') || flag === '--json' || flag === '--dry-run' || flag === '--fix' || flag === '--shots' || flag === '--propose' || flag === '--yes') {
      reject(`Flag ${flag} is not allowed.`);
    }
    if (!allowedFlags.has(flag.split('=')[0] ?? flag)) reject(`Flag ${flag} is not allowed for ${command}.`);
    if (typeof value === 'boolean') options[flag.slice(2)] = value;
    else if (typeof value === 'string') {
      if (value.startsWith('-') || value.includes('\0')) reject(`Value for ${flag} is not allowed.`);
      options[flag.slice(2)] = value;
    } else reject(`Value for ${flag} is not allowed.`);
  }

  if (command === 'check' && typeof options.only === 'string' && !CHECK_IDS.test(options.only)) reject('check --only expects IDs such as T5,T6.');
  if (command === 'tokens') {
    const sub = args[0];
    if (!sub || !TOKEN_READ.has(sub)) reject('Studio runs tokens presets, tokens diff, and tokens impact.');
    if (sub === 'impact' && args[1] && !TOKEN_PATH.test(args[1]) && !args[1].startsWith('--sb-')) reject('tokens impact expects a token path.');
    if (args.length > 2) reject('Too many tokens arguments.');
  }
  if (command === 'add') {
    if (args.length === 0) reject('add needs a component name.');
    for (const name of args) if (!NAME.test(name)) reject(`Component name "${name}" is not allowed.`);
  }
  if (command === 'generate' && args.length) reject('generate takes no arguments.');
  if (command === 'audit-page') {
    if (args.length !== 1) reject('audit-page needs one HTML file.');
    const file = args[0] ?? '';
    if (!/\.html?$/i.test(file)) reject('audit-page expects an HTML file.');
    insidePath(root, file);
  }
  if (command === 'audit-css') {
    if (args.length === 0) reject('audit-css needs a stylesheet path.');
    for (const path of args) {
      insidePath(root, path);
      if (isProtectedPath(root, resolveInside(root, path))) reject(`audit-css cannot target a protected path: ${path}`);
    }
  }
  if (command === 'measure') {
    if (args.length !== 1) reject('measure needs one target.');
    const target = args[0] ?? '';
    if (/^https?:\/\//i.test(target)) {
      let url: URL;
      try {
        url = new URL(target);
      } catch {
        reject('measure target is not a valid URL.');
      }
      if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') reject('measure URLs must stay on loopback.');
    } else insidePath(root, target);
  }
  if (['status', 'doctor', 'check', 'list', 'generate'].includes(command) && args.length) reject(`${command} takes no positional arguments.`);

  return { command, args, options, readOnly: READ.has(command), write: WRITE.has(command) };
}

export function commandKey(parsed: ParsedCommand): string {
  return JSON.stringify({ command: parsed.command, args: parsed.args, options: parsed.options });
}
