import { join } from 'node:path';
import { ENGINE, readJson } from '../../lib/files.mjs';
import type { Command, CommandContext, CommandResult } from '../types.mjs';

export default {
  name: 'version',
  group: 'meta',
  summary: 'Print the installed Sketchbook CLI version.',
  args: [],
  options: {},
  examples: ['sketchbook --version', 'sketchbook -v', 'sketchbook version'],
  mutates: false,
  project: false,
  dryRun: false,
  run({ out }: Pick<CommandContext, 'root' | 'args' | 'options' | 'json' | 'out' | 'human' | 'details'>): CommandResult {
    const version = readJson<{ version: string }>(join(ENGINE, 'package.json')).version;
    out(version);
    return { data: { version } };
  },
} satisfies Command;
