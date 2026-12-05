import { auditSkills, summarizeAudit } from '../lib/skill-catalog.mjs';
import type { CheckContext, CheckIssue, CheckResult } from './types.mjs';

export const id = 'H3';
export const title = 'Skill catalog: every canonical skill follows forge-me-a-skill, with valid briefs, links and CLI commands (source repo)';

export function run({ root }: CheckContext): CheckResult {
  const report = auditSkills(root, { scope: 'catalog' });
  if (!report.sources.length) return { errors: [], info: [`no ${'harness/templates/agent-catalog'} here: no canonical skills to check`] };
  if (!report.knownCommands) return { errors: [{ file: 'harness/cli/known-commands.json', msg: 'could not read the command allowlist', fix: 'Run npm run build:cli-docs or restore the file.' }] };
  const errors: CheckIssue[] = report.skills.flatMap((skill) => skill.issues.map((issue) => ({
    file: issue.file,
    msg: `${skill.id}: ${issue.msg}`,
    fix: issue.fix,
  })));
  const { checked, passed, failed } = summarizeAudit(report);
  return { errors, info: [`${checked} canonical skill(s): ${passed} passed, ${failed} failed`] };
}
