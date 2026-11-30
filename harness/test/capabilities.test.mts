// Capabilities manifest (automation protocol): versioned, JSON-complete, no side effects.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rm } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fixture, ROOT, must } from './helpers.mjs';
import { parseJson } from '../lib/files.mjs';
import '../cli/registry.mjs'; // evaluate the registry (which imports this command) before capabilities.mjs itself
import type { CapabilitiesData } from '../cli/commands/capabilities.mjs';
import { operationId, toolInputSchema, validate } from '../cli/commands/capabilities.mjs';
import type { Envelope } from '../cli/types.mjs';

const CLI = join(ROOT, 'harness/cli.mjs');
const cli = <D = unknown,>(dir: string, ...args: string[]) => {
  const r = spawnSync('node', [CLI, ...args], { cwd: dir, encoding: 'utf8' });
  let json: (Envelope & { data: D }) | null = null;
  try { json = parseJson<Envelope & { data: D }>(r.stdout); } catch { /* human output */ }
  return { code: r.status, out: r.stdout, err: r.stderr, json };
};

const envelope = (j: Envelope | null, command: string) => {
  assert.ok(j, 'stdout is JSON');
  for (const k of ['ok', 'command', 'changed', 'warnings', 'errors', 'next']) assert.ok(k in j, `envelope lacks ${k}`);
  assert.equal(j.command, command);
  assert.ok(Array.isArray(j.changed));
  assert.ok(Array.isArray(j.warnings));
  assert.ok(Array.isArray(j.errors));
};

test('capabilities returns a versioned manifest with every registered command', async () => {
  const dir = await fixture();
  const r = cli<CapabilitiesData>(dir, 'capabilities', '--json');
  envelope(r.json, 'capabilities');
  assert.equal(r.code, 0, r.out + r.err);
  assert.equal(r.json?.ok, true);
  assert.deepEqual(r.json?.changed, []);
  const data = must(r.json?.data, 'capabilities data');
  assert.equal(data.protocolVersion, '1.0.0');
  assert.equal(data.envelopeVersion, 1);
  assert.ok(data.engine.name);
  assert.ok(data.engine.version);
  assert.ok(data.commands.length > 0);
  assert.ok(data.commands.some((c) => c.name === 'status'));
  assert.ok(data.commands.some((c) => c.name === 'capabilities'));
  for (const c of data.commands) {
    assert.ok(c.name);
    assert.ok(c.group in data.groups, `${c.group} is not in groups`);
    assert.ok(c.summary);
    assert.ok(c.usage);
    assert.ok(Array.isArray(c.args));
    assert.ok(c.args.every((a) => typeof a.name === 'string' && typeof a.required === 'boolean'));
    assert.ok(typeof c.options === 'object');
    assert.ok(Array.isArray(c.examples));
    assert.equal(typeof c.mutates, 'boolean');
    assert.ok(
      ['read', 'write', 'delete', 'external-write', 'install', 'upgrade', 'privileged'].includes(c.risk),
      `${c.name} has an unknown risk ${c.risk}`,
    );
    if (c.subcommands) {
      assert.ok(Array.isArray(c.subcommands));
      for (const s of c.subcommands) {
        assert.ok(s.name);
        assert.ok(s.usage);
        assert.ok(s.summary);
        assert.equal(typeof s.mutates, 'boolean');
        assert.ok(
          ['read', 'write', 'delete', 'external-write', 'install', 'upgrade', 'privileged'].includes(s.risk),
          `${c.name} ${s.name} has an unknown risk ${s.risk}`,
        );
      }
    }
  }
  await rm(dir, { recursive: true });
});

test('capabilities describes itself as read-only and project-independent', async () => {
  const dir = await fixture();
  const data = must(cli<CapabilitiesData>(dir, 'capabilities', '--json').json?.data, 'data');
  const cap = data.commands.find((c) => c.name === 'capabilities');
  assert.ok(cap);
  assert.equal(cap.mutates, false);
  assert.equal(cap.project, false);
  assert.equal(cap.dryRun, undefined);
  assert.equal(cap.interactiveOnly, undefined);
  await rm(dir, { recursive: true });
});

// The bundled plugin baseline must always describe the live CLI exactly; the
// generator (plugins/opencode/scripts/generate-baseline-manifest.mjs) is the
// only way to update it, and this test fails when it has not been re-run.
const liveData = (): CapabilitiesData => {
  const r = cli<CapabilitiesData>(ROOT, 'capabilities', '--json');
  assert.equal(r.code, 0, r.out + r.err);
  return must(r.json?.data, 'capabilities data');
};

test('bundled plugin baseline manifest stays synchronized with the CLI', () => {
  const baselineFile = join(ROOT, 'plugins/opencode/src/generated/baseline-manifest.ts');
  const text = readFileSync(baselineFile, 'utf8');
  const start = text.indexOf('{', text.indexOf('BASELINE_MANIFEST'));
  const baseline = JSON.parse(text.slice(start, text.lastIndexOf('}') + 1)) as CapabilitiesData;
  const live = liveData();
  assert.deepEqual(
    baseline,
    live,
    'the bundled baseline manifest is stale: run npm run build:harness, then npm run generate:baseline --workspace @usesketchbook/opencode-plugin',
  );
});

test('every nested command has complete subcommand metadata and unique identities', () => {
  const data = liveData();
  validate(data);
  for (const c of data.commands) {
    const names = new Set<string>();
    for (const s of c.subcommands ?? []) {
      assert.equal(names.has(s.name), false, `${c.name} has duplicate subcommand ${s.name}`);
      names.add(s.name);
      assert.match(s.usage, new RegExp(`^sketchbook ${c.name} `), `${c.name}/${s.name} usage`);
      assert.ok(s.summary && !s.summary.startsWith('See `sketchbook help'), `${c.name}/${s.name} has a placeholder summary`);
      assert.ok(s.examples.length >= 1, `${c.name}/${s.name} has no examples`);
      assert.equal(typeof s.mutates, 'boolean');
      assert.ok(s.mutates ? s.risk !== 'read' : s.risk === 'read', `${c.name}/${s.name} risk does not match mutates`);
      assert.ok(operationId(c.name, s.name).includes('/'), 'operation id includes the subcommand');
    }
  }
});

test('nested commands expose a subcommand enum in the generated tool input schema (collision regression)', () => {
  const data = liveData();
  const nested = data.commands.filter((c) => c.subcommands?.length);
  assert.ok(nested.length >= 7, `expected the nested commands, got ${nested.map((c) => c.name).join(', ')}`);
  for (const c of nested) {
    const schema = toolInputSchema(c);
    const subcommand = schema.properties.subcommand as { enum?: string[]; type?: string } | undefined;
    assert.deepEqual(subcommand?.enum, c.subcommands?.map((s) => s.name), `${c.name} subcommand enum`);
    // Regression for the nested-commands schema collision: when the manifest
    // declares its own `subcommand` argument (tokens), it must be consumed by
    // the enum property, never re-added as a plain string property.
    if (c.args.some((a) => a.name === 'subcommand')) {
      assert.equal(subcommand?.type, 'string');
      const plain = c.args.filter((a) => a.name === 'subcommand').length;
      assert.equal(plain, 1, `${c.name} declares the subcommand argument once`);
      assert.equal(Object.keys(schema.properties).filter((k) => k === 'subcommand').length, 1);
    }
    assert.ok(schema.required.includes('subcommand'), `${c.name} requires subcommand`);
  }
});

test('every public non-interactive command gets a schema naming its args and options', () => {
  const data = liveData();
  for (const c of data.commands) {
    if (c.interactiveOnly) {
      assert.equal(c.mutates, false, `${c.name} is interactive-only but mutates`);
      continue;
    }
    const schema = toolInputSchema(c);
    assert.equal(schema.type, 'object');
    assert.equal(schema.additionalProperties, false);
    const properties = schema.properties as Record<string, unknown>;
    for (const a of c.args) {
      if (a.name === 'subcommand' && c.subcommands?.length) continue;
      assert.ok(a.name in properties, `${c.name} omits arg ${a.name}`);
      const expected = a.variadic ? 'array' : 'string';
      assert.equal((properties[a.name] as { type: string }).type, expected, `${c.name} arg ${a.name} type`);
      if (a.required) assert.ok(schema.required.includes(a.name), `${c.name} arg ${a.name} required`);
    }
    for (const [name, o] of Object.entries(c.options)) {
      assert.ok(name in properties, `${c.name} omits option ${name}`);
      assert.equal((properties[name] as { type: string }).type, o.type, `${c.name} option ${name} type`);
      if (o.value) {
        assert.deepEqual((properties[name] as { enum?: string[] }).enum, [o.value], `${c.name} option ${name} value constraint`);
      }
    }
    if (c.dryRun) assert.ok('dryRun' in properties, `${c.name} omits the dryRun property`);
    else assert.ok(!('dryRun' in properties), `${c.name} exposes an unsupported dryRun property`);
  }
});

test('risk classification matches mutation status', () => {
  const data = liveData();
  for (const c of data.commands) {
    if (c.mutates) assert.notEqual(c.risk, 'read', `${c.name} mutates but is classified read`);
    else assert.equal(c.risk, 'read', `${c.name} is read-only but classified ${c.risk}`);
  }
  const riskOf = (name: string, sub?: string): string => {
    const c = must(data.commands.find((x) => x.name === name), name);
    return sub ? must(c.subcommands?.find((s) => s.name === sub), `${name} ${sub}`).risk : c.risk;
  };
  assert.equal(riskOf('remove'), 'delete');
  assert.equal(riskOf('upgrade'), 'upgrade');
  assert.equal(riskOf('harness', 'add'), 'install');
  assert.equal(riskOf('kits', 'remove'), 'delete');
  assert.equal(riskOf('icons', 'remove'), 'delete');
  assert.equal(riskOf('tokens', 'remove'), 'delete');
  assert.equal(riskOf('status'), 'read');
  assert.equal(riskOf('tokens', 'diff'), 'read');
});

test('mutations keep dry-run support and non-previewable mutations stay excluded', () => {
  const data = liveData();
  const previewable = data.commands.filter((c) => c.mutates && !c.interactiveOnly && c.dryRun);
  assert.ok(previewable.length >= 10, `expected the previewable mutations, got ${previewable.map((c) => c.name).join(', ')}`);
  for (const c of previewable) assert.equal(c.dryRun, true, `${c.name} lost its dryRun flag`);
  // propagate and generate rebuild outputs without a --dry-run: the schema must
  // not advertise one, and the flag must stay absent from the manifest.
  for (const name of ['propagate', 'generate']) {
    const c = must(data.commands.find((x) => x.name === name), name);
    assert.equal(c.mutates, true);
    assert.equal(c.dryRun, undefined, `${name} must not claim dry-run support`);
    assert.ok(!('dryRun' in (toolInputSchema(c).properties as Record<string, unknown>)), `${name} schema advertises dryRun`);
  }
});

test('validate rejects duplicate command and subcommand identities', () => {
  const data = liveData();
  const cloned = (): CapabilitiesData => JSON.parse(JSON.stringify(data)) as CapabilitiesData;
  const duplicateCommand = cloned();
  const first = duplicateCommand.commands[0]!;
  duplicateCommand.commands.push({ ...first, name: first.name });
  assert.throws(() => validate(duplicateCommand), new RegExp(`duplicate command ${first.name}`));
  const tokens = cloned().commands.find((c) => c.name === 'tokens')!;
  tokens.subcommands?.push({ ...tokens.subcommands![0]!, name: tokens.subcommands![0]!.name });
  assert.throws(() => validate(clonedWith(tokens)), /duplicate subcommand tokens/);
  function clonedWith(modified: CapabilitiesData['commands'][number]): CapabilitiesData {
    const d = cloned();
    d.commands[d.commands.findIndex((c) => c.name === modified.name)] = modified;
    return d;
  }
});

test('validate rejects incomplete or misclassified metadata', () => {
  const data = liveData();
  const cloned = (): CapabilitiesData => JSON.parse(JSON.stringify(data)) as CapabilitiesData;
  const edit = (fn: (d: CapabilitiesData) => void): CapabilitiesData => { const d = cloned(); fn(d); return d; };
  assert.throws(() => validate(edit((d) => { const s = d.commands.find((c) => c.name === 'sync')!.subcommands![0]!; s.summary = 'See `sketchbook help sync`.'; })), /real summary/);
  assert.throws(() => validate(edit((d) => { const c = d.commands.find((x) => x.name === 'tokens')!; c.subcommands![0]!.examples = []; })), /needs at least one example/);
  assert.throws(() => validate(edit((d) => { const c = d.commands.find((x) => x.name === 'tokens')!; c.subcommands![0]!.usage = 'tokens rebuild'; })), /usage must start with/);
  assert.throws(() => validate(edit((d) => { const c = d.commands.find((x) => x.name === 'remove')!; c.risk = 'read'; })), /mutates but is classified read/);
  assert.throws(() => validate(edit((d) => { const c = d.commands.find((x) => x.name === 'status')!; c.risk = 'explode' as never; })), /unknown risk/);
  assert.throws(() => validate(edit((d) => { const c = d.commands.find((x) => x.name === 'harness')!; c.group = 'unknown-group' as never; })), /unknown group/);
  assert.throws(() => validate(edit((d) => { const s = d.commands.find((x) => x.name === 'evidence')!.subcommands![0]!; s.mutates = false; })), /is read-only but classified write/);
});
