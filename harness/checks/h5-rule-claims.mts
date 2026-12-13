import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { CHECKS } from './run.mjs';
import type { CheckContext, CheckIssue, CheckResult } from './types.mjs';

export const id = 'H5';
export const title = 'Canonical rules cite real checks and keep no stale manual-enforcement caveat (source repo)';

// An honest "manual" caveat is legal (SB-0170). It is stale only when the same paragraph also names a check that
// exists: the rule then claims both that nothing enforces it and that a check does.
const CAVEATS = [
  /manual for now/i,
  /no automated check yet/i,
  /no automated (?:pre-commit )?hook(?: for this)? yet/i,
];
const CHECK_REF = /[Cc]hecks?\s+`?([A-Z]\d{1,2})\b/g;

export function run({ root, config }: CheckContext): CheckResult {
  if (config.catalog?.source !== true) return { errors: [], info: ['not the catalog source repo: no canonical rules to audit'] };
  const rules = join(root, 'harness/templates/agent-catalog/rules');
  if (!existsSync(rules)) return { errors: [], info: ['no canonical rules here: nothing to audit'] };
  const known = new Set(CHECKS.map((c) => c.id));
  const errors: CheckIssue[] = [];
  const files = readdirSync(rules).filter((f) => f.endsWith('.md')).sort();
  for (const file of files) {
    const path = `harness/templates/agent-catalog/rules/${file}`;
    const text = readFileSync(join(rules, file), 'utf8');
    for (const m of text.matchAll(CHECK_REF)) {
      const ref = m[1];
      if (ref && !known.has(ref)) {
        errors.push({ file: path, token: ref, msg: `cites unknown check "${ref}"`, fix: 'Use a check ID from the CHECKS registry in harness/checks/run.mts.' });
      }
    }
    for (const paragraph of text.split(/\n\s*\n/)) {
      const caveat = CAVEATS.find((re) => re.test(paragraph));
      if (!caveat) continue;
      const enforcing = [...paragraph.matchAll(CHECK_REF)].map((m) => m[1]).find((ref) => ref && known.has(ref));
      if (enforcing) {
        errors.push({
          file: path,
          token: enforcing,
          msg: `stale caveat (/${caveat.source}/) beside check ${enforcing}: the paragraph says nothing enforces it and names a check that does`,
          fix: `Drop the caveat if check ${enforcing} enforces this; if part stays manual, give that part its own paragraph.`,
        });
      }
    }
  }
  return { errors, info: [`${files.length} canonical rule file(s) audited`] };
}
