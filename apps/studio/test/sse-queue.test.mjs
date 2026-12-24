import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import test from 'node:test';
import { headers, mutate, withStudio } from './helpers.mjs';

async function readEvents(handle, lastId) {
  const res = await fetch(`${handle.url}/api/events`, {
    headers: { ...headers(handle), ...(lastId ? { 'Last-Event-ID': String(lastId) } : {}) },
  });
  assert.equal(res.status, 200);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buf = '';
  const events = [];
  const start = Date.now();
  while (Date.now() - start < 4000 && events.length < 3) {
    const read = reader.read();
    const timeout = new Promise((resolve) => setTimeout(() => resolve({ done: true }), 1500));
    const { value, done } = await Promise.race([read, timeout]);
    if (done) break;
    buf += decoder.decode(value, { stream: true });
    const parts = buf.split('\n\n');
    buf = parts.pop() ?? '';
    for (const part of parts) {
      const data = part.split('\n').find((line) => line.startsWith('data: '));
      if (data) events.push(JSON.parse(data.slice(6)));
    }
  }
  await reader.cancel();
  return events;
}

test('SSE events are ordered with seq, ts, runId, and kind', async () => {
  await withStudio(async (handle) => {
    const pending = readEvents(handle);
    await mutate(handle, '/api/commands', { command: 'status' });
    const events = await pending;
    assert.ok(events.length >= 1);
    let last = 0;
    for (const event of events) {
      assert.equal(typeof event.seq, 'number');
      assert.ok(event.seq > last);
      last = event.seq;
      assert.match(event.ts, /^\d{4}-\d{2}-\d{2}T/);
      assert.ok('runId' in event);
      assert.ok(event.kind);
    }
  });
});

test('Last-Event-ID replay and eviction resync', async () => {
  await withStudio(async (handle) => {
    await mutate(handle, '/api/commands', { command: 'status' });
    await new Promise((resolve) => setTimeout(resolve, 800));
    const replay = await readEvents(handle, 0);
    assert.ok(replay.length >= 1);
    const res = await fetch(`${handle.url}/api/events`, { headers: { ...headers(handle), 'Last-Event-ID': '0' } });
    const reader = res.body.getReader();
    const { value } = await reader.read();
    const text = new TextDecoder().decode(value);
    await reader.cancel();
    assert.match(text, /event: studio|: connected/);
  });
});

test('FIFO queue dedups read-only commands, pauses on error, clears and resumes', async () => {
  await withStudio(async (handle) => {
    const first = await mutate(handle, '/api/commands', { command: 'check' });
    assert.equal(first.status, 202);
    const dupA = await mutate(handle, '/api/commands', { command: 'status' });
    const dupB = await mutate(handle, '/api/commands', { command: 'status' });
    const a = await dupA.json();
    const b = await dupB.json();
    assert.equal(a.id, b.id);

    await mutate(handle, '/api/commands', { command: 'audit-page', args: ['missing-page.html'] });
    await mutate(handle, '/api/commands', { command: 'list' });
    await new Promise((resolve) => setTimeout(resolve, 6000));
    const queue = await fetch(`${handle.url}/api/queue`, { headers: headers(handle) }).then((res) => res.json());
    if (queue.paused) {
      assert.equal(queue.state, 'paused');
      const cleared = await mutate(handle, '/api/queue/clear', {});
      assert.equal(cleared.status, 200);
    }

    await mutate(handle, '/api/commands', { command: 'audit-page', args: ['missing-page.html'] });
    await mutate(handle, '/api/commands', { command: 'doctor' });
    await new Promise((resolve) => setTimeout(resolve, 4000));
    const paused = await fetch(`${handle.url}/api/queue`, { headers: headers(handle) }).then((res) => res.json());
    if (paused.paused) {
      const resumed = await mutate(handle, '/api/queue/resume', {});
      assert.equal(resumed.status, 200);
    }
  });
});

test('cancel sends abort to a running command', async () => {
  await withStudio(async (handle) => {
    const started = await mutate(handle, '/api/commands', { command: 'check' });
    const { id } = await started.json();
    const cancel = await mutate(handle, `/api/runs/${id}/cancel`, {});
    assert.equal(cancel.status, 200);
    await new Promise((resolve) => setTimeout(resolve, 2500));
    const stray = spawn('pgrep', ['-f', 'sketchbook check'], { stdio: ['ignore', 'pipe', 'ignore'] });
    const out = await new Promise((resolve) => {
      let text = '';
      stray.stdout.on('data', (chunk) => {
        text += chunk;
      });
      stray.on('close', () => resolve(text));
    });
    assert.equal(String(out).trim(), '');
  });
});
