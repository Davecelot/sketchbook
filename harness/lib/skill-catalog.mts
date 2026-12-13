// One deterministic audit over skill folders: the canonical catalog in a source checkout, or the skill layers a
// project installs. Reuses the Claude-layer parser and command guard so `scripts/check-skills.mjs`, H3 and H1 do
// not drift apart (SB-0073).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, dirname, relative, resolve, sep } from 'node:path';
import { frontmatter, mentions, unknownMentions, skillProblems, SKILL_FOLDERS, loadKnown, DESCRIPTION_MAX } from './claude-layer.mjs';
import type { Frontmatter, KnownCommands } from './claude-layer.mjs';
import { isText } from './files.mjs';

export type SkillScope = 'auto' | 'catalog' | 'installed' | 'all';
export interface SkillIssue { file: string; msg: string; fix?: string }
export interface SkillAudit { id: string; source: string; issues: SkillIssue[] }
export interface SkillAuditReport { skills: SkillAudit[]; sources: string[]; knownCommands: KnownCommands | null }

const CANONICAL = 'harness/templates/agent-catalog';
const LAYERS: Array<{ path: string; mode: 'source' | 'rendered' }> = [
  { path: '.claude/skills', mode: 'rendered' },
  { path: 'move-to-.claude/skills', mode: 'rendered' },
  { path: '.agents/skills', mode: 'source' },
];

const fixFor = (msg: string): string | undefined => {
  if (msg.includes('frontmatter')) return 'Give it frontmatter with a name (its folder or file name) and a description.';
  if (msg.includes('Trigger:')) return 'Describe what the skill does, then end with a Trigger: clause.';
  if (msg.includes('sections')) return 'Follow the body skeleton in forge-me-a-skill.';
  if (msg.includes('folder')) return `Use only the approved folders: ${SKILL_FOLDERS.join(', ')}.`;
  if (msg.includes('link')) return 'Point resource links at files that ship with the skill, or use an absolute URL.';
  if (msg.includes('command')) return 'Name only commands that sketchbook help lists.';
  if (msg.includes('model')) return 'Let the client and person choose the model; do not name one in shared guidance.';
  return undefined;
};

const issue = (root: string, file: string, msg: string, fix?: string): SkillIssue => ({
  file: relative(root, file).split(sep).join('/'),
  msg,
  fix: fix ?? fixFor(msg),
});

const sections = (body: string): string[] => {
  const out: string[] = [];
  let code = false;
  for (const line of body.split('\n')) {
    if (line.startsWith('```')) code = !code;
    if (!code && line.startsWith('## ')) out.push(line.slice(3).trim());
  }
  return out;
};

const h1Titles = (body: string): string[] => {
  const out: string[] = [];
  let code = false;
  for (const line of body.split('\n')) {
    if (line.startsWith('```')) code = !code;
    else if (!code && /^#\s/.test(line)) out.push(line.replace(/^#\s+/, '').trim());
  }
  return out;
};

const bodyOf = (text: string): string => text.replace(/^---\n[\s\S]*?\n---\n/, '');

// A final labeled clause: Trigger begins a new sentence (or the description) and nothing follows it.
const hasFinalTrigger = (description: string): boolean => /(?:^|[.!?]\s+)Trigger:\s+\S[\s\S]*$/.test(description.trim());

const frontmatterKeys = (fm: Frontmatter | null): string[] => Object.keys(fm ?? {}).sort();
const shown = (value: unknown): string => typeof value === 'string' ? value : JSON.stringify(value) ?? 'undefined';

function describe(root: string, file: string, expected: string, mode: 'source' | 'rendered', folders: string[], fm: Frontmatter | null): SkillIssue[] {
  const issues: SkillIssue[] = [];
  if (!fm) return [issue(root, file, 'no frontmatter')];
  const description = typeof fm.description === 'string' ? fm.description : '';
  const keys = frontmatterKeys(fm);
  if (mode === 'source') {
    if (keys.join('|') !== 'description|name') {
      issues.push(issue(root, file, `canonical frontmatter has ${keys.length ? keys.join(', ') : 'no'} keys; keep only name and description`, 'Canonical sources stay white-label and small: rendered metadata and tool declarations are added by build:harness.'));
    }
  } else {
    for (const problem of skillProblems(expected, readFileSync(file, 'utf8'), folders)) {
      issues.push(issue(root, file, problem));
    }
    return issues;
  }
  if (fm.name !== expected) issues.push(issue(root, file, `name "${shown(fm.name ?? '')}" must be "${expected}"`));
  if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(expected)) issues.push(issue(root, file, `folder name "${expected}" is not lowercase-hyphens`));
  if (!description) issues.push(issue(root, file, 'description is empty'));
  else {
    if (description.length > DESCRIPTION_MAX) issues.push(issue(root, file, `description is ${description.length} characters; keep it at most ${DESCRIPTION_MAX}`));
    if (!hasFinalTrigger(description)) issues.push(issue(root, file, 'description does not end with a Trigger: clause'));
  }
  const body = bodyOf(readFileSync(file, 'utf8'));
  const titles = h1Titles(body);
  const first = body.split('\n').findIndex((line) => /^#\s/.test(line));
  const headings = sections(body);
  const firstHeading = body.split('\n').findIndex((line) => line.startsWith('## '));
  if (!titles.length) issues.push(issue(root, file, 'no level-one title'));
  else if (firstHeading !== -1 && first > firstHeading) issues.push(issue(root, file, 'the level-one title must come before the first ## section'));
  else if (titles.length !== 1) issues.push(issue(root, file, 'exactly one level-one title'));
  const expectedHeadings = ['When to use', 'Critical patterns', 'Decision tree'];
  if (headings.slice(0, 3).join('|') !== expectedHeadings.join('|')) {
    issues.push(issue(root, file, `sections must start with ${expectedHeadings.join(', ')} (found ${headings.slice(0, 3).join(', ') || 'none'})`));
  }
  if (headings.at(-1) !== 'Resources') issues.push(issue(root, file, 'last section must be Resources'));
  if (headings.at(-2) !== 'Commands') issues.push(issue(root, file, 'Commands must come right before Resources'));
  for (const folder of folders) if (!SKILL_FOLDERS.includes(folder)) issues.push(issue(root, file, `folder "${folder}/" is not one of ${SKILL_FOLDERS.join(', ')}`));
  return issues;
}

function briefIssues(root: string, file: string, expected: string, mode: 'source' | 'rendered', fm: Frontmatter | null): SkillIssue[] {
  if (!fm) return [issue(root, file, 'no frontmatter')];
  const out: SkillIssue[] = [];
  const keys = frontmatterKeys(fm);
  if (mode === 'source') {
    if (keys.join('|') !== 'description|name') out.push(issue(root, file, `canonical frontmatter has ${keys.length ? keys.join(', ') : 'no'} keys; keep only name and description`, 'Canonical briefs stay small and client-neutral; rendered metadata is added by build:harness.'));
  } else if (!fm.tools) out.push(issue(root, file, 'no tools (the brief\'s declared tool contract)'));
  if (fm.name !== expected) out.push(issue(root, file, `name "${shown(fm.name ?? '')}" must be "${expected}"`));
  if (fm.model && !['haiku', 'sonnet', 'opus'].includes(shown(fm.model))) out.push(issue(root, file, 'model must be one of haiku, sonnet or opus when a legacy brief declares one'));
  if (!fm.description) out.push(issue(root, file, 'description is empty'));
  const body = bodyOf(readFileSync(file, 'utf8'));
  if (!body.trim()) out.push(issue(root, file, 'brief body is empty'));
  else if (!/\b(?:input|inputs|read|told)\b/i.test(body) || !/\b(?:report|return|output|write)\b/i.test(body)) {
    out.push(issue(root, file, 'brief must say what to read and what to return'));
  }
  return out;
}

function linkIssues(root: string, file: string, text: string): SkillIssue[] {
  const body = bodyOf(text).replace(/```[\s\S]*?```/g, '').replace(/`[^`\n]*`/g, '');
  const out: SkillIssue[] = [];
  for (const m of body.matchAll(/\]\(([^)\s]+)\)/g)) {
    const target = ((m[1] ?? '').split('#')[0] ?? '');
    if (/^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(target)) continue;
    const abs = resolve(dirname(file), target);
    const rel = relative(root, abs);
    if (rel.startsWith('..') || !existsSync(abs)) {
      out.push(issue(root, file, `resource link "${target}" does not resolve to a shipped file`));
    } else if (!rel.startsWith('harness/templates/agent-catalog') && !(rel.startsWith('.claude/') || rel.startsWith('.agents/') || rel.startsWith('move-to-.claude/'))) {
      out.push(issue(root, file, `resource link "${target}" points outside the skill package`, 'Keep skill resources inside its own folder so the installed package stays complete.'));
    }
  }
  return out;
}

function auditSkill(root: string, dir: string, mode: 'source' | 'rendered', known: KnownCommands | null): SkillAudit {
  const id = dir.split(sep).at(-1) ?? dir;
  const file = join(dir, 'SKILL.md');
  const relFile = relative(root, file).split(sep).join('/');
  const issues: SkillIssue[] = [];
  if (!existsSync(file)) {
    return { id, source: relative(root, dir).split(sep).join('/'), issues: [issue(root, join(dir, 'SKILL.md'), 'no SKILL.md')] };
  }
  const folders = readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
  const text = readFileSync(file, 'utf8');
  const fm = frontmatter(text);
  issues.push(...describe(root, file, id, mode, folders, fm));
  if (mode === 'source') {
    for (const loose of readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile() && e.name !== 'SKILL.md').map((e) => e.name).sort()) {
      issues.push(issue(root, join(dir, loose), `loose file "${loose}" beside SKILL.md; move it into one of the approved folders`));
    }
  }
  if (known) {
    for (const bad of unknownMentions(mentions(text, { markdown: true }), known)) {
      issues.push(issue(root, file, bad, 'Name only commands that sketchbook help lists.'));
    }
  }
  issues.push(...linkIssues(root, file, text));
  const agents = join(dir, 'agents');
  if (existsSync(agents)) {
    for (const entry of readdirSync(agents, { withFileTypes: true }).filter((e) => e.isFile() && e.name.endsWith('.md')).sort((a, b) => a.name.localeCompare(b.name))) {
      const brief = join(agents, entry.name);
      const briefText = readFileSync(brief, 'utf8');
      const expected = entry.name.replace(/\.md$/, '');
      issues.push(...briefIssues(root, brief, expected, mode, frontmatter(briefText)));
      if (known) for (const bad of unknownMentions(mentions(briefText, { markdown: true }), known)) issues.push(issue(root, brief, bad));
      issues.push(...linkIssues(root, brief, briefText));
    }
  }
  for (const nested of folders.filter((f) => SKILL_FOLDERS.includes(f) && f !== 'agents')) {
    for (const rel of readdirSync(join(dir, nested), { withFileTypes: true }).filter((e) => e.isFile()).sort((a, b) => a.name.localeCompare(b.name))) {
      const file2 = join(dir, nested, rel.name);
      if (!isText(file2)) continue;
      const text2 = readFileSync(file2, 'utf8');
      if (known) for (const bad of unknownMentions(mentions(text2, { markdown: file2.endsWith('.md') }), known)) issues.push(issue(root, file2, bad));
      if (file2.endsWith('.md')) issues.push(...linkIssues(root, file2, text2));
    }
  }
  return { id, source: relFile, issues };
}

const rootsFor = (root: string, scope: SkillScope): Array<{ path: string; mode: 'source' | 'rendered' }> => {
  if (scope === 'catalog') return [{ path: CANONICAL, mode: 'source' }];
  if (scope === 'installed') return LAYERS;
  if (scope === 'all') return [{ path: CANONICAL, mode: 'source' }, ...LAYERS];
  return existsSync(join(root, CANONICAL)) ? [{ path: CANONICAL, mode: 'source' }] : LAYERS;
};

export function auditSkills(root: string, { scope = 'auto' }: { scope?: SkillScope } = {}): SkillAuditReport {
  const known = loadKnown(root);
  const sources: string[] = [];
  const skills: SkillAudit[] = [];
  for (const { path, mode } of rootsFor(root, scope)) {
    const base = join(root, path);
    if (!existsSync(base)) continue;
    sources.push(path);
    for (const entry of readdirSync(base, { withFileTypes: true }).filter((e) => e.isDirectory()).sort((a, b) => a.name.localeCompare(b.name))) {
      if (['rules', 'commands'].includes(entry.name)) continue;
      skills.push(auditSkill(root, join(base, entry.name), mode, known));
    }
  }
  return { skills, sources, knownCommands: known };
}

export function summarizeAudit(report: SkillAuditReport): { checked: number; passed: number; failed: number } {
  const checked = report.skills.length;
  const failed = report.skills.filter((s) => s.issues.length).length;
  return { checked, passed: checked - failed, failed };
}
