import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { CheckContext, CheckIssue, CheckResult } from './types.mjs';

export const id = 'H4';
export const title = 'Local verification policy: no hosted CI workflows (source repo, SB-0120)';

// SB-0120 keeps this repository's verification on the contributor's machine; a workflow file would
// promise enforcement it does not have. Installed projects choose their own CI, so H4 is source-only.
export function run({ root, config }: CheckContext): CheckResult {
  if (config.catalog?.source !== true) return { errors: [], info: ['not the catalog source repo: projects choose their own CI'] };
  const errors: CheckIssue[] = [];
  const workflows = join(root, '.github/workflows');
  if (existsSync(workflows)) {
    for (const entry of readdirSync(workflows, { withFileTypes: true })) {
      if (/\.ya?ml$/.test(entry.name)) {
        errors.push({
          file: `.github/workflows/${entry.name}`,
          msg: 'hosted CI workflow: verification must stay local under SB-0120',
          fix: 'Delete the workflow; keep enforcement in local Git hooks and sketchbook check.',
        });
      }
    }
  }
  return { errors };
}
