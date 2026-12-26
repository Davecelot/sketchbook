import assert from 'node:assert/strict';
import test from 'node:test';
import { mutate, withStudio } from './helpers.mjs';

const blocked = ['approve', 'remove', 'upgrade', 'git', 'publish', 'init'];

test('command allowlist rejects writes and shell-like names', async () => {
  await withStudio(async (handle) => {
    for (const command of blocked) {
      const res = await mutate(handle, '/api/commands', { command });
      assert.equal(res.status, 400, command);
    }
    const inject = await mutate(handle, '/api/commands', { command: 'check', args: ['--fix'] });
    assert.equal(inject.status, 400);
    const shell = await mutate(handle, '/api/commands', { command: 'status; rm -rf /' });
    assert.equal(shell.status, 400);
    const write = await mutate(handle, '/api/commands', { command: 'generate' });
    assert.equal(write.status, 400);
  });
});

test('add rejects component names longer than 64 characters', async () => {
  const long = `A${'b'.repeat(64)}`;
  await withStudio(async (handle) => {
    const res = await mutate(handle, '/api/commands', { command: 'add', args: [long] });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.match(String(body.error), /not allowed/);
  });
});

test('spawn uses shell false via allowlisted status', async () => {
  await withStudio(async (handle) => {
    const res = await mutate(handle, '/api/commands', { command: 'status' });
    assert.equal(res.status, 202);
    const body = await res.json();
    assert.ok(body.id);
  });
});
