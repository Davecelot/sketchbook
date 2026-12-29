import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT } from './helpers.mjs';
import { isEngineSourceRepo, projectDesignAdapter, workflowsForProject, workflowsRouteToFigma } from '../lib/design-adapter.mjs';
import { parseJson } from '../lib/files.mjs';
import type { Envelope } from '../cli/types.mjs';

const CLI = join(ROOT, 'harness/cli.mjs');
const run = (cwd: string, ...args: string[]) => {
  const r = spawnSync('node', [CLI, ...args], { cwd, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  let json: Envelope | null;
  try { json = parseJson<Envelope>(r.stdout); } catch { json = null; }
  return { code: r.status, out: r.stdout, err: r.stderr, json };
};

test('engine source detection ignores a consumer harness/kits directory', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sketchbook-consumer-'));
  try {
    await mkdir(join(dir, 'harness/kits'), { recursive: true });
    await writeFile(join(dir, 'package.json'), JSON.stringify({ name: '@example/civic-ds' }));
    await writeFile(join(dir, 'harness.config.json'), JSON.stringify({
      prefix: 'civic',
      adapters: { design: { tool: null } },
      designAdapter: 'none',
    }));
    await writeFile(join(dir, 'AGENT-WORKFLOWS.md'), '# Civic workflows\n\nDesign adapter is none.\n');
    assert.equal(isEngineSourceRepo(dir), false);
    await writeFile(join(dir, 'package.json'), JSON.stringify({ name: '@usesketchbook/cli' }));
    assert.equal(isEngineSourceRepo(dir), false);
    assert.equal(isEngineSourceRepo(ROOT), true);
    assert.equal(projectDesignAdapter(dir), 'none');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('upgrade --dry-run treats a consumer harness/kits tree as an installed project', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sketchbook-upgrade-kits-'));
  try {
    await mkdir(join(dir, 'harness/kits'), { recursive: true });
    await writeFile(join(dir, 'package.json'), JSON.stringify({ name: '@example/civic-ds', type: 'module' }));
    await writeFile(join(dir, 'harness.config.json'), JSON.stringify({
      prefix: 'civic',
      adapters: { design: { tool: null, file: null } },
      agentProfiles: ['generic'],
      harnessVersion: '0.16.2',
    }));
    await writeFile(join(dir, 'AGENT-WORKFLOWS.md'), '# Civic workflows\n\nThe active adapter is none. Do not route work to design-figma.\n');
    const r = run(dir, 'upgrade', '--dry-run');
    assert.equal(r.code, 0, r.out + r.err);
    assert.doesNotMatch(r.out + r.err, /--from/);
    assert.match(r.out, /installed engine/);
    assert.match(r.out, /Existing agent files kept: AGENT-WORKFLOWS\.md/);
    assert.doesNotMatch(r.out, /Would (?:add|update)[^\n]*\n(?: {2}[^\n]+\n)* {2}AGENT-WORKFLOWS\.md/);
    assert.doesNotMatch(r.out, /design-figma/);
    assert.equal(await readFile(join(dir, 'AGENT-WORKFLOWS.md'), 'utf8'), '# Civic workflows\n\nThe active adapter is none. Do not route work to design-figma.\n');
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('designAdapter none does not install Figma-routing AGENT-WORKFLOWS during catalog refresh', async () => {
  const catalog = await readFile(join(ROOT, 'harness/templates/project/AGENT-WORKFLOWS.md'), 'utf8');
  assert.equal(workflowsRouteToFigma(catalog), true);
  const dir = await mkdtemp(join(tmpdir(), 'sketchbook-adapter-none-'));
  try {
    await writeFile(join(dir, 'harness.config.json'), JSON.stringify({
      prefix: 'civic',
      adapters: { design: { tool: 'none' } },
      agentProfiles: ['generic'],
    }));
    await writeFile(join(dir, 'AGENT-WORKFLOWS.md'), '# Civic workflows\n\nAdapter none.\n');
    const stripped = workflowsForProject(dir, catalog);
    assert.equal(workflowsRouteToFigma(stripped), false);
    const preview = run(dir, 'harness', 'add', 'rule:project/workflows', '--agent', 'generic', '--dry-run');
    assert.equal(preview.code, 0, preview.out + preview.err);
    assert.doesNotMatch(preview.out, /Conflicts/);
    const install = run(dir, 'harness', 'add', 'rule:project/workflows', '--agent', 'generic');
    assert.equal(install.code, 0, install.out + install.err);
    const installedRule = await readFile(join(dir, '.agents/sketchbook/rules/AGENT-WORKFLOWS.md'), 'utf8');
    assert.equal(workflowsRouteToFigma(installedRule), false);
    assert.equal(await readFile(join(dir, 'AGENT-WORKFLOWS.md'), 'utf8'), '# Civic workflows\n\nAdapter none.\n');
    const upgrade = run(dir, 'upgrade', '--dry-run');
    assert.match(upgrade.out, /installed engine/);
    assert.doesNotMatch(upgrade.out, /Would (?:add|update)[^\n]*\n(?: {2}[^\n]+\n)* {2}AGENT-WORKFLOWS\.md/);
    assert.doesNotMatch(upgrade.out, /design-figma/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
