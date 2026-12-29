import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT } from './helpers.mjs';
import { defaultExamples, fillWorkspaceExamples } from '../lib/preview-examples.mjs';
import { validate } from '../lib/schema.mjs';
import { readFileSync } from 'node:fs';

const schema = JSON.parse(readFileSync(join(ROOT, 'spec/schemas/contract.schema.json'), 'utf8'));

test('contracts without examples stay valid and examples accept nested children', () => {
  const button = JSON.parse(readFileSync(join(ROOT, 'spec/components/button/contract.json'), 'utf8'));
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

test('default examples cover compound parts and required labels', () => {
  const accordion = defaultExamples(JSON.parse(readFileSync(join(ROOT, 'spec/components/accordion/contract.json'), 'utf8')))[0];
  assert.ok(accordion?.children?.some((child) => child.tag === 'accordion-item'));
  const command = defaultExamples(JSON.parse(readFileSync(join(ROOT, 'spec/components/command/contract.json'), 'utf8')))[0];
  assert.equal(command?.attrs?.label, 'Command');
  assert.ok(command?.children?.some((child) => child.tag === 'command-input'));
  const select = defaultExamples(JSON.parse(readFileSync(join(ROOT, 'spec/components/native-select/contract.json'), 'utf8')))[0];
  assert.equal(select?.attrs?.label, 'NativeSelect');
  assert.ok(select?.children?.some((child) => child.tag === 'option'));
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
    assert.equal(JSON.parse(await readFile(join(dir, 'spec/components/button/contract.json'), 'utf8')).examples, undefined);
    const written = fillWorkspaceExamples(dir);
    assert.deepEqual(written.updated, ['spec/components/button/contract.json']);
    assert.ok(JSON.parse(await readFile(join(dir, 'spec/components/button/contract.json'), 'utf8')).examples.length);
    assert.equal(JSON.parse(await readFile(join(dir, 'spec/components/badge/contract.json'), 'utf8')).examples[0].slot, 'Keep me');
    const cli = spawnSync(process.execPath, [join(ROOT, 'harness/cli.mjs'), 'examples', '--dry-run'], { cwd: dir, encoding: 'utf8' });
    assert.equal(cli.status, 0, cli.stdout + cli.stderr);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('built harness/cli.mjs stays executable', () => {
  const mode = spawnSync('stat', ['-c', '%a', join(ROOT, 'harness/cli.mjs')], { encoding: 'utf8' });
  assert.match(mode.stdout.trim(), /7[0-7][0-7]|755|775/);
});
