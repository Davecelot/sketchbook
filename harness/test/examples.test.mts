import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync } from 'node:fs';
import { mkdtemp, mkdir, readFile, writeFile, rm, symlink, link, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, fixture, edit, readJson, sourceRepoOnly } from './helpers.mjs';
import { defaultExamples, fillWorkspaceExamples } from '../lib/preview-examples.mjs';
import { validate, type Schema } from '../lib/schema.mjs';
import { parseJson } from '../lib/files.mjs';
import { runChecks } from '../checks/run.mjs';
import type { ComponentContract } from '../../generated/types/contract.js';
import type { HarnessConfigJson } from '../../generated/types/harness-config.js';

test('contracts without examples stay valid and examples accept nested children', sourceRepoOnly, async () => {
  const schema = parseJson<Schema>(await readFile(join(ROOT, 'spec/schemas/contract.schema.json'), 'utf8'));
  const button = await readJson<ComponentContract & { examples?: unknown }>(ROOT, 'spec/components/button/contract.json');
  const without = { ...button };
  delete without.examples;
  assert.equal(validate(schema, without).length, 0);
  const withExamples = {
    ...without,
    examples: [{
      attrs: { variant: 'primary' },
      slot: 'Save',
      children: [{ tag: 'span', slot: 'Save' }],
      properties: { open: true },
    }],
  };
  assert.equal(validate(schema, withExamples).length, 0);
});

test('default examples cover compound parts and required labels', sourceRepoOnly, async () => {
  const accordion = defaultExamples(await readJson<ComponentContract>(ROOT, 'spec/components/accordion/contract.json'))[0];
  assert.ok(accordion?.children?.some((child) => child.tag === 'accordion-item'));
  const command = defaultExamples(await readJson<ComponentContract>(ROOT, 'spec/components/command/contract.json'))[0];
  assert.equal(command?.attrs?.label, 'Command');
  assert.ok(command?.children?.some((child) => child.tag === 'command-input'));
  const select = defaultExamples(await readJson<ComponentContract>(ROOT, 'spec/components/native-select/contract.json'))[0];
  assert.equal(select?.attrs?.label, 'Native select');
  assert.ok(select?.children?.some((child) => child.tag === 'option'));
  const card = defaultExamples(await readJson<ComponentContract>(ROOT, 'spec/components/card/contract.json'))[0];
  assert.ok(card?.children?.some((child) => child.tag === 'card-header' || child.tag === 'card-content'));
  const tabs = defaultExamples(await readJson<ComponentContract>(ROOT, 'spec/components/tabs/contract.json'))[0];
  const trigger = tabs?.children?.flatMap((child) => child.children ?? []).find((child) => child.tag === 'tabs-trigger')
    ?? tabs?.children?.find((child) => child.tag === 'tabs-trigger');
  const panel = tabs?.children?.find((child) => child.tag === 'tabs-content');
  assert.equal(trigger?.attrs?.value, panel?.attrs?.value);
  const groupLabel = defaultExamples({ component: 'DateInput', tag: 'sb-date-input', props: { label: { type: 'text' } } })[0];
  assert.equal(groupLabel?.attrs?.label, 'Date input');
  const group = defaultExamples(await readJson<ComponentContract>(ROOT, 'spec/components/button-group/contract.json'))[0];
  assert.doesNotMatch(JSON.stringify(group), /non-interactive|documentation|shaped like/i);
  const button = defaultExamples(await readJson<ComponentContract>(ROOT, 'spec/components/button/contract.json'))[0];
  assert.equal(button?.attrs?.href, undefined);
  const pagination = defaultExamples(await readJson<ComponentContract>(ROOT, 'spec/components/pagination/contract.json'))[0];
  assert.equal(pagination?.attrs?.label, 'Pagination');
  const sidebar = defaultExamples(await readJson<ComponentContract>(ROOT, 'spec/components/sidebar/contract.json'))[0];
  assert.equal(sidebar?.children?.find((child) => child.tag === 'sidebar-header')?.slot, 'Workspace');
  const accordionTrigger = defaultExamples(await readJson<ComponentContract>(ROOT, 'spec/components/accordion/contract.json'))[0]
    ?.children?.[0]?.children?.find((child) => child.tag === 'accordion-trigger');
  assert.equal(accordionTrigger?.slot, 'Overview');
  const crumb = defaultExamples(await readJson<ComponentContract>(ROOT, 'spec/components/breadcrumb/contract.json'))[0];
  const separator = crumb?.children?.[0]?.children?.find((child) => child.tag === 'breadcrumb-separator');
  assert.equal(separator?.slot ?? '', '/');
});

function collectText(node: { slot?: string; attrs?: Record<string, unknown>; children?: unknown[] } | undefined, out: string[] = []): string[] {
  if (!node) return out;
  if (typeof node.slot === 'string' && node.slot) out.push(node.slot);
  if (typeof node.attrs?.label === 'string') out.push(node.attrs.label);
  for (const child of node.children ?? []) collectText(child as { slot?: string; children?: unknown[] }, out);
  return out;
}

test('generated examples keep distinct part text and composed controls', sourceRepoOnly, async () => {
  const table = defaultExamples(await readJson<ComponentContract>(ROOT, 'spec/components/table/contract.json'))[0];
  const tableText = collectText(table);
  assert.ok(tableText.includes('Name') && tableText.includes('Status'));
  assert.ok(tableText.includes('Ada Lovelace') && tableText.includes('Ready'));
  assert.equal(tableText.includes('Table'), false);
  const command = defaultExamples(await readJson<ComponentContract>(ROOT, 'spec/components/command/contract.json'))[0];
  const input = command?.children?.find((child) => child.tag === 'command-input');
  assert.equal(input?.attrs?.value, undefined);
  assert.equal(input?.slot, undefined);
  const items: string[] = [];
  const walkItems = (node: { tag?: string; slot?: string; children?: unknown[] } | undefined) => {
    if (node?.tag === 'command-item' && node.slot) items.push(node.slot);
    for (const child of node?.children ?? []) walkItems(child as { tag?: string; slot?: string; children?: unknown[] });
  };
  walkItems(command);
  assert.ok(items.length >= 2);
  assert.equal(new Set(items).size, items.length);
  const dialog = defaultExamples(await readJson<ComponentContract>(ROOT, 'spec/components/dialog/contract.json'))[0];
  assert.equal(dialog?.children?.[0]?.children?.[0]?.tag, 'button');
  const group = defaultExamples(await readJson<ComponentContract>(ROOT, 'spec/components/button-group/contract.json'))[0];
  assert.ok(group?.children?.some((child) => child.tag === 'button'));
  const tabs = defaultExamples(await readJson<ComponentContract>(ROOT, 'spec/components/tabs/contract.json'))[0];
  const triggers: Array<{ attrs?: Record<string, unknown>; slot?: string }> = [];
  const panels: Array<{ attrs?: Record<string, unknown>; slot?: string }> = [];
  const walkTabs = (node: { tag?: string; attrs?: Record<string, unknown>; slot?: string; children?: unknown[] } | undefined) => {
    if (node?.tag === 'tabs-trigger') triggers.push(node);
    if (node?.tag === 'tabs-content') panels.push(node);
    for (const child of node?.children ?? []) walkTabs(child as { tag?: string; children?: unknown[] });
  };
  walkTabs(tabs);
  assert.ok(triggers.length >= 2 && panels.length >= 2);
  assert.deepEqual(triggers.map((item) => item.attrs?.value), panels.map((item) => item.attrs?.value));
  assert.equal(new Set(triggers.map((item) => item.slot)).size, triggers.length);
  const card = defaultExamples(await readJson<ComponentContract>(ROOT, 'spec/components/card/contract.json'))[0];
  const cardText = collectText(card).filter((text) => text !== 'medium');
  assert.equal(new Set(cardText).size, cardText.length);
  assert.equal(cardText.includes('Card'), false);
  const avatar = defaultExamples(await readJson<ComponentContract>(ROOT, 'spec/components/avatar/contract.json'))[0];
  assert.equal(avatar?.children?.find((child) => child.tag === 'avatar-fallback')?.slot, 'AL');
  const skeleton = defaultExamples(await readJson<ComponentContract>(ROOT, 'spec/components/skeleton/contract.json'))[0];
  assert.equal(skeleton?.slot, undefined);
  assert.equal(skeleton?.children, undefined);
  const summary = defaultExamples({
    component: 'SummaryList',
    tag: 'civic-summary-list',
    props: { label: { type: 'text' } },
    content: { default: { required: true, multiple: true, notes: 'One or more civic-summary-list-row elements.' } },
    elements: [{
      tag: 'civic-summary-list-row',
      props: { question: { type: 'text' } },
      content: { answer: { required: false, notes: 'The answer, in slot=answer.' } },
    }],
  })[0];
  const rows: Array<{ slot?: string; children?: Array<{ attrs?: Record<string, unknown>; slot?: string }> }> = [];
  const walkRows = (node: { tag?: string; slot?: string; children?: unknown[] } | undefined) => {
    if (node?.tag === 'summary-list-row') rows.push(node as { slot?: string; children?: Array<{ attrs?: Record<string, unknown>; slot?: string }> });
    for (const child of node?.children ?? []) walkRows(child as { tag?: string; children?: unknown[] });
  };
  walkRows(summary);
  assert.ok(rows.length >= 1);
  assert.equal(rows[0]?.children?.find((child) => child.attrs?.slot === 'answer')?.slot, 'Ada Lovelace');
  assert.equal(rows[0]?.slot, 'Ada Lovelace');
  const stepper = defaultExamples({
    component: 'Stepper',
    tag: 'civic-stepper',
    elements: [{
      tag: 'civic-stepper-step',
      content: {
        default: { required: true, notes: 'Step label text.' },
        description: { required: false, notes: 'Optional description.' },
      },
    }],
    content: { default: { required: true, multiple: true, component: 'civic-stepper-step' } },
  })[0];
  const step = stepper?.children?.[0];
  const label = step?.slot || step?.children?.find((child) => child.attrs?.slot == null)?.slot;
  assert.ok(label);
});

test('sketchbook examples writes missing examples and keeps authored ones', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sketchbook-examples-'));
  try {
    await writeFile(join(dir, 'harness.config.json'), JSON.stringify({ prefix: 'sb' }));
    await mkdir(join(dir, 'spec/components/button'), { recursive: true });
    await mkdir(join(dir, 'spec/components/badge'), { recursive: true });
    await writeFile(join(dir, 'spec/components/button/contract.json'), JSON.stringify({
      component: 'Button', tag: 'sb-button', props: { label: { type: 'slot' } }, content: {},
    }, null, 2));
    await writeFile(join(dir, 'spec/components/badge/contract.json'), JSON.stringify({
      component: 'Badge', tag: 'sb-badge', props: {}, examples: [{ slot: 'Keep me' }],
    }, null, 2));
    const dry = fillWorkspaceExamples(dir, { dryRun: true });
    assert.deepEqual(dry.updated, ['spec/components/button/contract.json']);
    assert.equal((await readJson<{ examples?: unknown }>(dir, 'spec/components/button/contract.json')).examples, undefined);
    const written = fillWorkspaceExamples(dir);
    assert.deepEqual(written.updated, ['spec/components/button/contract.json']);
    assert.ok((await readJson<{ examples?: unknown[] }>(dir, 'spec/components/button/contract.json')).examples?.length);
    assert.equal((await readJson<{ examples: { slot: string }[] }>(dir, 'spec/components/badge/contract.json')).examples[0]?.slot, 'Keep me');
    const cli = spawnSync(process.execPath, [join(ROOT, 'harness/cli.mjs'), 'examples', '--dry-run'], { cwd: dir, encoding: 'utf8' });
    assert.equal(cli.status, 0, cli.stdout + cli.stderr);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('sketchbook examples reports an unknown component and exits non-zero', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sketchbook-examples-missing-'));
  try {
    await writeFile(join(dir, 'harness.config.json'), JSON.stringify({ prefix: 'sb' }));
    await mkdir(join(dir, 'spec/components/button'), { recursive: true });
    await writeFile(join(dir, 'spec/components/button/contract.json'), JSON.stringify({
      component: 'Button', tag: 'sb-button', props: {}, examples: [{ slot: 'Keep' }],
    }, null, 2));
    const cli = spawnSync(process.execPath, [join(ROOT, 'harness/cli.mjs'), 'examples', 'nope-component'], { cwd: dir, encoding: 'utf8' });
    assert.notEqual(cli.status, 0, cli.stdout + cli.stderr);
    assert.match(cli.stdout + cli.stderr, /Unknown component "nope-component"/);
    assert.doesNotMatch(cli.stdout + cli.stderr, /already has preview examples/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

async function examplesFixture(): Promise<{ dir: string; outside: string }> {
  const dir = await mkdtemp(join(tmpdir(), 'sketchbook-examples-link-'));
  const outside = await mkdtemp(join(tmpdir(), 'sketchbook-examples-out-'));
  await writeFile(join(dir, 'harness.config.json'), JSON.stringify({ prefix: 'sb' }));
  await writeFile(join(outside, 'contract.json'), JSON.stringify({ component: 'Leak', tag: 'sb-leak', props: {}, marker: 'outside' }, null, 2));
  return { dir, outside };
}

test('sketchbook examples refuses a contract.json symlink and leaves the outside file unchanged', async () => {
  const { dir, outside } = await examplesFixture();
  try {
    await mkdir(join(dir, 'spec/components/button'), { recursive: true });
    await symlink(join(outside, 'contract.json'), join(dir, 'spec/components/button/contract.json'));
    assert.throws(() => fillWorkspaceExamples(dir), /Symlink is not allowed/);
    assert.equal((await readJson<{ marker: string }>(outside, 'contract.json')).marker, 'outside');
  } finally {
    await rm(dir, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
  }
});

test('sketchbook examples refuses a hard-linked contract.json and leaves the outside file unchanged', async () => {
  const { dir, outside } = await examplesFixture();
  try {
    await mkdir(join(dir, 'spec/components/button'), { recursive: true });
    await link(join(outside, 'contract.json'), join(dir, 'spec/components/button/contract.json'));
    assert.throws(() => fillWorkspaceExamples(dir), /Hard-linked file is not allowed/);
    assert.equal((await readJson<{ marker: string }>(outside, 'contract.json')).marker, 'outside');
  } finally {
    await rm(dir, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
  }
});

test('sketchbook examples refuses a symlinked component folder and leaves the outside file unchanged', async () => {
  const { dir, outside } = await examplesFixture();
  try {
    await mkdir(join(dir, 'spec/components'), { recursive: true });
    await mkdir(join(outside, 'button'), { recursive: true });
    await writeFile(join(outside, 'button/contract.json'), JSON.stringify({ component: 'Leak', tag: 'sb-leak', props: {}, marker: 'outside-folder' }, null, 2));
    await symlink(join(outside, 'button'), join(dir, 'spec/components/button'));
    assert.throws(() => fillWorkspaceExamples(dir), /Symlink is not allowed/);
    assert.equal((await readJson<{ marker: string }>(outside, 'button/contract.json')).marker, 'outside-folder');
  } finally {
    await rm(dir, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
  }
});

test('an older consumer contract without examples still matches the catalog and needs no plan', async () => {
  const dir = await fixture();
  try {
    cpSync(join(ROOT, 'harness/catalog'), join(dir, 'harness/catalog'), { recursive: true });
    await edit<HarnessConfigJson>(dir, 'harness.config.json', (config) => { config.approval = { ...config.approval, requireRecord: true }; });
    for (const name of await readdir(join(dir, 'spec/components'))) {
      const file = join(dir, 'spec/components', name, 'contract.json');
      const contract = parseJson<Record<string, unknown>>(await readFile(file, 'utf8'));
      delete contract.examples;
      await writeFile(file, JSON.stringify(contract, null, 2) + '\n');
      await rm(join(dir, 'spec/components', name, 'plan.md'), { force: true });
    }
    const report = await runChecks(dir, { only: ['C4', 'C5'] });
    const missing = report.results.flatMap((result) => result.errors.filter((error) => /missing plan/.test(error.msg)));
    assert.deepEqual(missing, []);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('built harness/cli.mjs stays executable', () => {
  const mode = spawnSync('stat', ['-c', '%a', join(ROOT, 'harness/cli.mjs')], { encoding: 'utf8' });
  assert.match(mode.stdout.trim(), /7[0-7][0-7]|755|775/);
});
