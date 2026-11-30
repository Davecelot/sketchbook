// Capabilities manifest (automation protocol): versioned, JSON-complete, no side effects.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fixture, ROOT, must } from './helpers.mjs';
import { parseJson } from '../lib/files.mjs';
import type { CapabilitiesData } from '../cli/commands/capabilities.mjs';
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
