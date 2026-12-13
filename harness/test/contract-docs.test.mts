// Check C6 and the contract-docs generator: the generated regions of contract.md (Props / API table,
// variant matrix) are rendered from contract.json, spliced between contract-doc:generated markers, and
// drift between the two is rejected. Rendering itself is unit-tested; drift is tested on a fixture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { contractRegions, extractRegion, matrixRegion, propsRegion, spliceRegion, startMarker, endMarker } from '../lib/contract-docs.mjs';
import { runChecks } from '../checks/run.mjs';
import { fixture, failing } from './helpers.mjs';
import { parseJson } from '../lib/files.mjs';
import type { ComponentContract } from '../../generated/types/contract.js';

const CONTRACT: ComponentContract = {
  component: 'Tabs', tag: 'sb-tabs', status: 'draft', platforms: ['web', 'design'], summary: 'Tabs.',
  props: { value: { type: 'text', default: '', reflect: true, note: 'Selected tab.' } },
  events: { change: { bubbles: true, composed: true, detail: '{ value: string }', note: 'Fires on select.' } },
  elements: [{ tag: 'sb-tabs-list', summary: 'The list.', props: { variant: { type: 'variant', values: ['primary', 'line'], default: 'primary', note: 'Look.' } } }],
  variantMatrix: { dimensions: { variant: ['primary', 'line'], orientation: ['horizontal', 'vertical'] }, excludedCombinations: [{ variant: 'line', orientation: 'vertical', reason: 'No use case.' }] },
  anatomy: [{ name: 'root', role: 'container', parent: null }],
  content: {}, states: {}, accessibility: { role: 'none', accessibleNameSource: 'none', keyboard: {}, contrast: [] },
  tokens: {}, openQuestions: [],
};

test('props region renders host and element props plus events', () => {
  const region = propsRegion(CONTRACT)!;
  assert.match(region, /^\| Element \| Prop \| Type \| Default \| Notes \|/);
  assert.match(region, /\| `sb-tabs` \| `value` \| text \| "" \| Selected tab\. \|/);
  assert.match(region, /\| `sb-tabs` \| `change` \(event\) \| \{ value: string \} \| — \| Fires on select\. \|/);
  assert.match(region, /\| `sb-tabs-list` \| `variant` \| primary, line \| primary \| Look\. \|/);
});

test('matrix region lists dimensions, the count and exclusions with reasons', () => {
  const region = matrixRegion(CONTRACT)!;
  assert.match(region, /^`variant` \(primary, line\) × `orientation` \(horizontal, vertical\) = 4 combinations, 1 excluded\.$/m);
  assert.match(region, /^- `variant=line` × `orientation=vertical` — No use case\.$/m);
});

test('a contract without structured data renders no region', () => {
  const none = { ...CONTRACT, props: {}, events: {}, elements: [], variantMatrix: undefined } as unknown as ComponentContract;
  assert.equal(propsRegion(none), null);
  assert.equal(matrixRegion(none), null);
  assert.deepEqual(contractRegions(none), { props: null, matrix: null });
});

test('splice is idempotent and keeps human prose outside the markers', () => {
  const md = '## 3. Props / API\n\n| old | table |\n| --- | --- |\n| x | y |\n\nHuman note.\n\n## 4. Variant matrix\nNone.\n';
  const once = spliceRegion(md, 'props', 'REGION', 'Human note.');
  const twice = spliceRegion(once, 'props', 'REGION');
  assert.equal(once, twice);
  assert.match(once, /contract-doc:generated:props start -->\nREGION\n<!-- contract-doc:generated:props end -->\n\nHuman note\.\n\n## 4\. Variant matrix/);
  assert.equal(extractRegion(once, 'props'), 'REGION');
  assert.equal(extractRegion(md, 'props'), null);
  assert.equal(spliceRegion('no heading here', 'props', 'REGION'), 'no heading here');
  assert.equal(extractRegion(`${once}\n${once}`, 'props'), '', 'a duplicated block is not silently checked once');
});

test('props rows carry the HTML attribute, required and proposal from the contract', () => {
  const contract = { ...CONTRACT, props: { errorMessage: { type: 'text', attribute: 'error-message', required: true, proposal: true, note: 'Error.' } }, events: {}, elements: [] } as unknown as ComponentContract;
  assert.match(propsRegion(contract)!, /\| `errorMessage` \(`error-message`\) \| text \| — \| Required\. Proposal\. Error\. \|/);
});

test('C6 passes the current repository (the generator owns the regions)', async () => {
  const r = await runChecks(process.cwd(), { only: ['C6'] });
  assert.deepEqual(failing(r), []);
});

test('C6 rejects drift between contract.json and the generated region', async () => {
  const dir = await fixture();
  try {
    const mdPath = join(dir, 'spec/components/tabs/contract.md');
    const md = await readFile(mdPath, 'utf8');
    assert.ok(md.includes(startMarker('props')), 'the fixture installs the generated regions');
    const json = parseJson<ComponentContract>(await readFile(join(dir, 'spec/components/tabs/contract.json'), 'utf8'));
    // Drift: a prop note changed in the JSON.
    const value = (json.props as Record<string, { note: string }>)['value']!;
    value.note = 'Changed by the test.';
    await writeFile(join(dir, 'spec/components/tabs/contract.json'), JSON.stringify(json, null, 2) + '\n');
    const drift = await runChecks(dir, { only: ['C6'] });
    assert.deepEqual(failing(drift), ['C6']);
    const outcome = drift.results.find((r) => r.id === 'C6');
    assert.ok(outcome && outcome.errors.length, 'C6 reports the drift');
    assert.match(outcome.errors[0]!.msg, /props region differs/);
    // Unmatched markers also fail.
    await writeFile(mdPath, md.replace(endMarker('props'), ''));
    const unmatched = await runChecks(dir, { only: ['C6'] });
    assert.deepEqual(failing(unmatched), ['C6']);
    // A section with no markers fails in the source repo and is team-owned elsewhere.
    await writeFile(mdPath, md.replace(startMarker('props'), '').replace(endMarker('props'), ''));
    assert.deepEqual(failing(await runChecks(dir, { only: ['C6'] })), ['C6']);
    const configPath = join(dir, 'harness.config.json');
    const config = parseJson<{ catalog?: unknown }>(await readFile(configPath, 'utf8'));
    delete config.catalog;
    await writeFile(configPath, JSON.stringify(config, null, 2));
    assert.deepEqual(failing(await runChecks(dir, { only: ['C6'] })), []);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
