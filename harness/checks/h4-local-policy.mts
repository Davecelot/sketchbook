import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { CheckContext, CheckIssue, CheckResult } from './types.mjs';

export const id = 'H4';
export const title = 'Local verification policy: only the dependency-audit workflow (source repo, SB-0173)';

// SB-0120 keeps this repository's verification on the contributor's machine. SB-0173 allows one
// SHA-pinned dependency-audit workflow; any other workflow would promise enforcement the local
// gates do not have. Installed projects choose their own CI, so H4 is source-only.
const ALLOWED = new Set(['security.yml']);

export function run({ root, config }: CheckContext): CheckResult {
  if (config.catalog?.source !== true) return { errors: [], info: ['not the catalog source repo: projects choose their own CI'] };
  const errors: CheckIssue[] = [];
  const workflows = join(root, '.github/workflows');
  if (existsSync(workflows)) {
    for (const entry of readdirSync(workflows, { withFileTypes: true })) {
      if (/\.ya?ml$/.test(entry.name) && !ALLOWED.has(entry.name)) {
        errors.push({
          file: `.github/workflows/${entry.name}`,
          msg: 'hosted CI workflow: verification must stay local under SB-0120, except the dependency-audit workflow in SB-0173',
          fix: 'Delete the workflow; keep enforcement in local Git hooks and sketchbook check. The allowed hosted job is `.github/workflows/security.yml`.',
        });
      }
    }
  }
  return { errors };
}
