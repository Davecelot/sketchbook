// npm run check:skills -> a deterministic per-skill audit of the canonical catalog (in a source checkout) or the
// installed skill layers (in a project). Reuses harness/lib/skill-catalog.mjs, so it and check H3 agree.
import { parseArgs } from 'node:util';
import { resolve } from 'node:path';
import { auditSkills, summarizeAudit } from '../harness/lib/skill-catalog.mjs';
import type { SkillScope } from '../harness/lib/skill-catalog.mjs';
import { isMain } from '../harness/lib/files.mjs';

interface Options { scope: SkillScope; json: boolean; root: string }

function parse(args: string[]): Options | { error: string } {
  try {
    const { values, positionals } = parseArgs({ args, options: { scope: { type: 'string' }, json: { type: 'boolean' } }, allowPositionals: true });
    const root = positionals[0] ?? process.cwd();
    const scope = (values.scope ?? 'auto') as SkillScope;
    if (!['auto', 'catalog', 'installed', 'all'].includes(scope)) return { error: `unknown --scope ${String(values.scope)}` };
    if (positionals.length > 1) return { error: 'pass at most one project root' };
    return { scope, json: Boolean(values.json), root: resolve(process.cwd(), root) };
  } catch (error) {
    return { error: error instanceof Error ? error.message : String(error) };
  }
}

function run({ scope, json, root }: Options): number {
  const report = auditSkills(root, { scope });
  const { checked, passed, failed } = summarizeAudit(report);
  if (json) console.log(JSON.stringify({ ok: failed === 0, root, scope, checked, passed, failed, skills: report.skills }, null, 2));
  else {
    if (!report.sources.length) console.log(`no skills to check under ${root} (scope ${scope})`);
    for (const skill of report.skills.sort((a, b) => a.id.localeCompare(b.id))) {
      console.log(`${skill.issues.length ? 'FAIL' : 'PASS'}  ${skill.id}  (${skill.source})`);
      for (const i of skill.issues) {
        console.log(`      ${i.file}: ${i.msg}`);
        if (i.fix) console.log(`        fix: ${i.fix}`);
      }
    }
    console.log(`\n${checked} skill(s) checked: ${passed} passed, ${failed} failed`);
  }
  return failed ? 1 : 0;
}

if (isMain(import.meta.url)) {
  const options = parse(process.argv.slice(2));
  if ('error' in options) {
    console.error(`${options.error}\n  usage: npm run check:skills [--scope auto|catalog|installed|all] [--json] [root]`);
    process.exitCode = 1;
  } else process.exitCode = run(options);
}
