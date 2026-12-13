// The deterministic skill-catalog audit (scripts/check-skills.mjs and check H3) and its rules, including the real
// catalog: every shipped skill follows forge-me-a-skill (SB-0073).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT, sourceRepoOnly } from './helpers.mjs';
import { auditSkills, summarizeAudit } from '../lib/skill-catalog.mjs';
import * as h3 from '../checks/h3-skill-catalog.mjs';

const goodSkill = [
  '---', 'name: demo-skill', 'description: >', '  Does one workflow consistently.', '  Trigger: when the person asks for that workflow.',
  '---', '', '# Demo Skill', '',
  '## When to use', '', 'Use this skill when the workflow is requested.', '',
  '## Critical patterns', '', '1. Read the inputs before changing anything.', '',
  '## Decision tree', '', '```text', 'Unclear? -> ask first.', 'Otherwise -> proceed.', '```', '',
  '## Commands', '', '```bash', 'sketchbook check', '```', '',
  '## Resources', '', '- `agents/reviewer.md`: a fresh-context reviewer.', '',
].join('\n');
const goodBrief = ['---', 'name: reviewer', 'description: Fresh-context review of the demo output.', '---', '', 'Read the target and its evidence. Return Keep, Concerns and unverified checks.', ''].join('\n');

const withSkill = (name: string, skill: string, brief?: string): string => {
  const dir = mkdtempSync(join(tmpdir(), 'sb-skills-'));
  mkdirSync(join(dir, 'harness/templates/agent-catalog', name, 'agents'), { recursive: true });
  writeFileSync(join(dir, 'harness/templates/agent-catalog', name, 'SKILL.md'), skill);
  if (brief !== undefined) writeFileSync(join(dir, 'harness/templates/agent-catalog', name, 'agents/reviewer.md'), brief);
  return dir;
};

const issues = (report: ReturnType<typeof auditSkills>, id: string): string[] =>
  report.skills.find((s) => s.id === id)?.issues.map((i) => `${i.file}: ${i.msg}`) ?? [];

test('every canonical catalog skill follows the skill standard', sourceRepoOnly, () => {
  const report = auditSkills(ROOT, { scope: 'catalog' });
  const bad = report.skills.filter((s) => s.issues.length).map((s) => `${s.id}: ${s.issues.map((i) => i.msg).join('; ')}`);
  assert.deepEqual(bad, []);
  assert.equal(report.skills.length, 14);
  assert.deepEqual(summarizeAudit(report), { checked: 14, passed: 14, failed: 0 });
});

test('the auditor accepts a standard skill and brief', () => {
  const dir = withSkill('demo-skill', goodSkill, goodBrief);
  try {
    const report = auditSkills(dir, { scope: 'catalog' });
    assert.deepEqual(issues(report, 'demo-skill'), []);
    assert.deepEqual(summarizeAudit(report), { checked: 1, passed: 1, failed: 0 });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the auditor rejects structural drift with a file, message and fix', () => {
  const bad = [
    '---', 'name: demo-skill', 'description: Does things without a trigger.', 'metadata:', '  version: "1.0.0"',
    '---', '## Workflow', '## Resources', '', '[missing](../does-not-exist.md)', '```bash', 'sketchbook teleport', '```', '',
  ].join('\n');
  const dir = withSkill('Demo Skill', bad, '---\nname: other\ndescription: Reviews.\n---\nDo the review.\n');
  try {
    mkdirSync(join(dir, 'harness/templates/agent-catalog/Demo Skill/subagents'), { recursive: true });
    const report = auditSkills(dir, { scope: 'catalog' });
    const found = issues(report, 'Demo Skill').join('\n');
    for (const expected of [
      'canonical frontmatter has description, metadata, name keys',
      'name "demo-skill" must be "Demo Skill"',
      'folder name "Demo Skill" is not lowercase-hyphens',
      'description does not end with a Trigger: clause',
      'no level-one title',
      'sections must start with When to use, Critical patterns, Decision tree',
      'Commands must come right before Resources',
      'folder "subagents/"',
      'resource link "../does-not-exist.md"',
      'unknown command "teleport"',
      'name "other" must be "reviewer"',
      'brief must say what to read and what to return',
    ]) assert.ok(found.includes(expected), `expected ${expected}; got:\n${found}`);
    assert.deepEqual(summarizeAudit(report), { checked: 1, passed: 0, failed: 1 });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the auditor rejects a loose top-level file beside SKILL.md in a canonical skill', () => {
  const dir = withSkill('demo-skill', goodSkill, goodBrief);
  try {
    writeFileSync(join(dir, 'harness/templates/agent-catalog/demo-skill/settings.example.json'), '{}\n');
    const found = issues(auditSkills(dir, { scope: 'catalog' }), 'demo-skill');
    assert.deepEqual(found, ['harness/templates/agent-catalog/demo-skill/settings.example.json: loose file "settings.example.json" beside SKILL.md; move it into one of the approved folders']);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('check H3 reports the catalog and rejects a broken canonical skill', () => {
  const dir = withSkill('demo-skill', goodSkill, goodBrief);
  try {
    assert.equal(h3.run({ root: dir } as never).errors?.length, 0);
    writeFileSync(join(dir, 'harness/templates/agent-catalog/demo-skill/SKILL.md'), goodSkill.replace('## When to use', '## Workflow'));
    const result = h3.run({ root: dir } as never);
    assert.ok(result.errors?.some((e) => e.msg.includes('demo-skill: sections must start with')));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('check-skills.mjs exits 0 on the real catalog and 1 with --json findings', sourceRepoOnly, () => {
  const clean = execFileSync('node', [join(ROOT, 'scripts/check-skills.mjs'), ROOT, '--json'], { encoding: 'utf8' });
  assert.equal((JSON.parse(clean) as { ok: boolean }).ok, true);
  const bad = [
    '---', 'name: demo-skill', 'description: No trigger.', '---', '# Demo Skill', '## Workflow', '## Resources', '',
  ].join('\n');
  const dir = mkdtempSync(join(tmpdir(), 'sb-check-skills-'));
  try {
    mkdirSync(join(dir, 'harness/templates/agent-catalog/demo-skill'), { recursive: true });
    writeFileSync(join(dir, 'harness/templates/agent-catalog/demo-skill/SKILL.md'), bad);
    let failed = false;
    let output = '';
    try { output = execFileSync('node', [join(ROOT, 'scripts/check-skills.mjs'), dir, '--json'], { encoding: 'utf8' }); }
    catch (error) { failed = true; output = (error as { stdout?: string }).stdout ?? ''; }
    assert.equal(failed, true);
    const parsed = JSON.parse(output) as { ok: boolean; failed: number; skills: Array<{ issues: Array<{ msg: string }> }> };
    assert.equal(parsed.ok, false);
    assert.equal(parsed.failed, 1);
    assert.ok(parsed.skills[0]?.issues.some((i) => i.msg.includes('Trigger:')));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
