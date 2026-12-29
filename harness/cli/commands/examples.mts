import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fillWorkspaceExamples } from '../../lib/preview-examples.mjs';
import type { Command } from '../types.mjs';

export default {
  name: 'examples',
  group: 'components',
  summary: 'Write default preview examples into component contracts that do not already declare them. Existing examples are kept.',
  args: [{ name: 'component', required: false, variadic: true, description: 'Optional component folder names, for example button or date-input' }],
  options: {},
  examples: ['sketchbook examples --dry-run', 'sketchbook examples button', 'sketchbook examples'],
  mutates: true,
  dryRun: true,
  run({ root, args, dryRun, out }) {
    const names = args.map((name) => name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')).filter(Boolean);
    const missing = names.filter((name) => !existsSync(join(root, 'spec/components', name, 'contract.json')));
    if (missing.length) {
      return {
        exitCode: 1,
        errors: missing.map((name) => ({
          file: `spec/components/${name}/contract.json`,
          msg: `Unknown component "${name}".`,
          fix: 'sketchbook list --installed',
        })),
      };
    }
    const result = fillWorkspaceExamples(root, { dryRun, names });
    if (result.updated.length) out(`${dryRun ? 'Would write' : 'Wrote'} preview examples in ${result.updated.length} contract(s):\n  ${result.updated.join('\n  ')}`);
    else out('Every selected contract already has preview examples.');
    if (result.skipped.length) out(`Kept existing examples (${result.skipped.length}).`);
    return {
      changed: dryRun ? [] : result.updated,
      data: result,
      next: dryRun && result.updated.length ? 'sketchbook examples' : result.updated.length ? 'sketchbook propagate' : 'sketchbook check',
    };
  },
} satisfies Command;
