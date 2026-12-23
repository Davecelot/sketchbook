import assert from 'node:assert/strict';
import test from 'node:test';
import { mutate, withStudio } from './helpers.mjs';

test('dry-run preview requires confirm and rejects stale fingerprints', async () => {
  await withStudio(async (handle) => {
    const preview = await mutate(handle, '/api/preview', { command: 'add', args: ['Studio Probe'], options: { blank: true } });
    const body = await preview.json();
    assert.equal(preview.status, 200, JSON.stringify(body));
    assert.ok(body.files.length >= 1);
    assert.ok(body.operationId);
    assert.ok(body.fingerprint);
    assert.ok(Array.isArray(body.diff));

    const noConfirm = await mutate(handle, '/api/apply', { operationId: body.operationId, fingerprint: body.fingerprint });
    assert.equal(noConfirm.status, 400);

    const stale = await mutate(handle, '/api/apply', { operationId: body.operationId, fingerprint: '00'.repeat(32), confirm: true });
    assert.equal(stale.status, 409);
  });
});

test('protected path writes stay blocked for unexpected plans', async () => {
  await withStudio(async (handle) => {
    const res = await mutate(handle, '/api/commands', { command: 'audit-css', args: ['generated/css/tokens.css'] });
    assert.equal(res.status, 400);
  });
});
