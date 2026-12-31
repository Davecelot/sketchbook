// The command registry: one module per command in harness/cli/commands. Dispatch loads only the requested command;
// help, docs, known-commands.json and capabilities load the metadata they need on demand.
// cli.mjs, help, the interactive menu, docs/cli.md and harness/cli/known-commands.json read it.
import type { Command, GroupId, SubcommandInfo } from './types.mjs';

// Keep this list beside the files it names: a new hand-written module is added here, then to commands/.
const COMMAND_NAMES = ['init', 'harness', 'workspace', 'studio', 'status', 'doctor', 'upgrade', 'migrate', 'promote', 'propagate', 'generate', 'prefix', 'swap', 'add', 'approve', 'remove', 'list', 'kits', 'tokens', 'presets', 'brand', 'icons', 'api', 'audit-css', 'audit-page', 'audit-decisions', 'measure', 'evidence', 'sync', 'docs', 'check', 'selftest', 'explain', 'examples', 'help', 'version', 'capabilities'] as const;
type CommandName = typeof COMMAND_NAMES[number];

const load = async (name: CommandName): Promise<Command> => ((await import(`./commands/${name}.mjs`)) as { default: Command }).default;

export const GROUPS: Record<GroupId, string> = { project: 'Project', components: 'Components', tokens: 'Tokens', design: 'Design file', quality: 'Quality', meta: 'Help' };

export const commands = async (): Promise<Command[]> => Promise.all(COMMAND_NAMES.map(load));
export const find = async (name: string): Promise<Command | undefined> => ((COMMAND_NAMES as readonly string[]).includes(name) ? load(name as CommandName) : undefined);
// Subcommands may be declared as plain words (sync) or as {name, usage, summary, mutates, examples} (tokens).
export const subcommandsOf = (c: Pick<Command, 'name' | 'mutates' | 'subcommands'>): SubcommandInfo[] =>
  (c.subcommands ?? []).map((s) => (typeof s === 'string' ? { name: s, usage: `sketchbook ${c.name} ${s}`, summary: `See \`sketchbook help ${c.name}\`.`, mutates: c.mutates, examples: [] } : s));
