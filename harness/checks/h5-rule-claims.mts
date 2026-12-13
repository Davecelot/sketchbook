import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CheckContext, CheckIssue, CheckResult } from './types.mjs';

export const id = 'H5';
export const title = 'Canonical rules do not claim manual enforcement that exists (source repo)';

// Rules stay short and truthful. A rule that still says "manual for now" or "no automated check yet"
// about something a deterministic check enforces drifts from the code; a `check <ID>` pointer must
// name a real check.
const STALE = [
  /manual for now/i,
  /no automated check yet/i,
  /no automated (?:pre-commit )?hook(?: for this)? yet/i,
];
const CHECK_REF = /[Cc]hecks?\s+`?([A-Z]\d{1,2})\b/g;
const knownChecks = (root: string): Set<string> | null => {
  const dir = join(root, 'harness/checks');
  if (!existsSync(dir)) return null;
  return new Set(readdirSync(dir).flatMap((f) => /^([a-z]\d{1,2})-[^.]+\.mts$/.exec(f)?.[1]?.toUpperCase() ?? []));
};

export function run({ root }: CheckContext): CheckResult {
  const rules = join(root, 'harness/templates/agent-catalog/rules');
  if (!existsSync(rules)) return { errors: [], info: ['no canonical rules here: nothing to audit'] };
  const known = knownChecks(root);
  const errors: CheckIssue[] = [];
  const files = readdirSync(rules).filter((f) => f.endsWith('.md')).sort();
  for (const file of files) {
    const path = `harness/templates/agent-catalog/rules/${file}`;
    const text = readFileSync(join(rules, file), 'utf8');
    for (const re of STALE) {
      if (re.test(text)) {
        errors.push({
          file: path,
          msg: `stale enforcement claim (/${re.source}/): a deterministic check already covers this or the claim is out of date`,
          fix: 'Point at the enforcing check and its ID, or drop the claim.',
        });
      }
    }
    if (known) {
      for (const m of text.matchAll(CHECK_REF)) {
        const id = m[1];
        if (id && !known.has(id)) {
          errors.push({ file: path, msg: `cites unknown check "${id}"`, fix: 'Use a check ID from harness/checks/run.mts.' });
        }
      }
    }
  }
  return { errors, info: [`${files.length} canonical rule file(s) audited`] };
}
