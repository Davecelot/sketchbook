import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { measure, referenceProposal, writeReferenceProposal, PROPOSAL_OUT } from '../commands/measure.mjs';
import measureCommand from '../cli/commands/measure.mjs';
import { parseJson } from '../lib/files.mjs';

// One planted defect per detector: a 23 px slip on an 8 px rhythm, two near-identical greys, a 3.5:1 date, a font
// that never loads, a 400 ms overshooting transition, the link color reused on a heading, no reduced-motion or
// :focus-visible rule.
const PLANTED = `<!doctype html><html><head><meta charset="utf-8"><title>probe</title><style>
body { margin: 0; padding: 32px; background: #faf9f7; color: #1f2933; font: 16px/1.5 Georgia, serif; }
h1 { font: 32px/1.2 'Nonexistent Display', serif; margin: 0 0 24px; }
h2 { color: #0f766e; font-size: 20px; margin: 0 0 16px; }
a { color: #0f766e; }
.col { padding-top: 23px; margin-bottom: 8px; }
.date { color: #8a8478; font-size: 13px; }
.meta { color: #6b7280; font-size: 14px; }
.note { color: #6c7381; font-size: 14px; }
button { padding: 8px 16px; transition: transform 400ms cubic-bezier(.3, 1.6, .6, 1); }
</style></head><body>
<h1>Field notes</h1>
<h2>Six blocks</h2>
<div class="col"><p>Entry text with <a href="#n">a link</a>.</p><p class="date">November 2</p></div>
<p class="meta">Filed under weather</p><p class="note">Two greys a hair apart</p>
<button>Save</button>
</body></html>`;

let chromiumReady: boolean | string = false;
try { const { chromium } = await import('@playwright/test'); const b = await chromium.launch(); await b.close(); chromiumReady = true; } catch { chromiumReady = 'needs Playwright with Chromium (npx playwright install chromium)'; }
const browserTest = (name: string, fn: () => Promise<void>): void => { void test(name, { skip: chromiumReady === true ? false : chromiumReady }, fn); };

const kinds = (fs: { kind: string }[]): string[] => [...new Set(fs.map((f) => f.kind))].sort();

browserTest('measure finds each planted defect and labels it measured', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sb-measure-'));
  try {
    await writeFile(join(dir, 'page.html'), PLANTED);
    const report = await measure(dir, 'page.html', { widths: [390, 1440], themes: ['light', 'dark'] });
    assert.deepEqual(kinds(report.findings), ['color-role', 'contrast', 'focus-visible', 'font-fallback', 'motion-duration', 'motion-overshoot', 'near-duplicate', 'near-miss-spacing', 'reduced-motion', 'theme']);
    const msg = report.findings.map((f) => f.msg).join('\n');
    assert.match(msg, /#0F766E marks interactive text and also non-interactive text/);
    assert.match(msg, /23px spacing is 1px from 24px/);
    assert.match(msg, /#8A8478 on #FAF9F7 is 3\.5\d?:1, below 4\.5:1/);
    assert.match(msg, /"Nonexistent Display" is named first/);
    assert.match(msg, /A 400ms transition/);
    assert.ok(report.findings.every((f) => f.label === 'measured'), 'a solid page gives only measured values');
    assert.equal(report.viewports.length, 4);
    assert.deepEqual(report.findings.find((f) => f.kind === 'near-miss-spacing')?.viewport, '390px light, 1440px light, 390px dark, 1440px dark');
  } finally { await rm(dir, { recursive: true, force: true }); }
});

browserTest('measure labels contrast over a gradient as estimated, never as a ratio', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sb-measure-'));
  try {
    await writeFile(join(dir, 'hero.html'), '<!doctype html><body style="margin:0"><div style="background:linear-gradient(#7c3aed,#c084fc);padding:40px"><p style="color:#fff">On a gradient</p><span style="background:rgba(255,255,255,.2);color:#fff">pill</span></div></body>');
    const [v] = (await measure(dir, 'hero.html', { widths: [1440], themes: ['light'] })).viewports;
    const rows = v?.contrast ?? [];
    assert.ok(rows.length >= 1);
    assert.ok(rows.every((r) => r.label === 'estimated' && r.ratio === null), JSON.stringify(rows));
  } finally { await rm(dir, { recursive: true, force: true }); }
});

browserTest('measure stays quiet on a cream link and on default 1em paragraph margins', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sb-measure-'));
  try {
    await writeFile(join(dir, 'quiet.html'), '<!doctype html><body style="margin:0;padding:24px;font:17px/1.5 Arial,sans-serif;background:#1b1a17;color:#fff4dc"><p>Members only</p><p>Write to <a href="#m" style="color:#fff4dc">the desk</a></p></body>');
    const report = await measure(dir, 'quiet.html', { widths: [1440], themes: ['light'] });
    assert.deepEqual(report.findings.filter((f) => f.kind === 'color-role' || f.kind === 'near-miss-spacing'), []);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

browserTest('measure reports a 1px edge slip only between blocks the eye compares', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sb-measure-'));
  try {
    const page = (gap: number): string => `<!doctype html><body style="margin:0;padding:24px;font:16px/1.5 Arial,sans-serif"><p style="margin:0">First block</p><div style="height:${gap}px"></div><p style="margin:0 0 0 1px">Second block</p></body>`;
    await writeFile(join(dir, 'near.html'), page(16));
    await writeFile(join(dir, 'far.html'), page(600));
    const edges = async (f: string): Promise<number> => (await measure(dir, f, { widths: [1440], themes: ['light'] })).findings.filter((x) => x.kind === 'near-miss-edge').length;
    assert.equal(await edges('near.html'), 1);
    assert.equal(await edges('far.html'), 0);
  } finally { await rm(dir, { recursive: true, force: true }); }
});

browserTest('measure names the innermost elements that push a page past the viewport', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sb-measure-'));
  try {
    await writeFile(join(dir, 'wide.html'), '<!doctype html><body style="margin:0"><section><div class="row" style="display:flex;gap:40px"><p style="flex:none;width:300px">Left column</p><p class="pin" style="flex:none;width:300px">Right column</p></div></section></body>');
    const report = await measure(dir, 'wide.html', { widths: [390, 1440], themes: ['light'] });
    const overflow = report.findings.filter((f) => f.kind === 'overflow');
    assert.equal(overflow.length, 1, 'only the 390px viewport overflows');
    assert.match(overflow[0]!.msg, /At 390px the page is 640px wide/);
    assert.match(overflow[0]!.where.join(';'), /p\.pin "Right column" \(right edge 640px\)/);
    assert.doesNotMatch(overflow[0]!.where.join(';'), /div\.row|section/, 'containers that only inherit the width are not named');
  } finally { await rm(dir, { recursive: true, force: true }); }
});

browserTest('measure writes nothing without --shots or --propose; --propose writes only the reference proposal', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sb-measure-'));
  try {
    await writeFile(join(dir, 'page.html'), PLANTED);
    const report = await measure(dir, 'page.html', { widths: [1440], themes: ['light'] });
    assert.ok(!existsSync(join(dir, 'generated')), 'a plain measure writes no files');
    assert.equal(writeReferenceProposal(dir, report), PROPOSAL_OUT);
    const p = parseJson<ReturnType<typeof referenceProposal>>(await readFile(join(dir, PROPOSAL_OUT), 'utf8'));
    assert.equal(p.provenance.label, 'measured');
    assert.equal(p.provenance.viewport, '1440px light');
    assert.ok(p.fontSizes.some((s) => s.value === 16), 'the body size is proposed');
    assert.ok(p.colors.clusters.some((c) => c.value === '#0F766E'), 'the accent is a color cluster');
    assert.equal(p.proposedFoundations.typography.baseSize, 16);
    assert.ok(p.proposedFoundations.spacing.steps.every(Number.isInteger), 'the planted 23px slip stays out of the proposed scale');
    assert.ok(p.spacing.values.some((s) => s.value === 23), 'and stays listed for review');
  } finally { await rm(dir, { recursive: true, force: true }); }
});

test('sketchbook measure --dry-run lists what it would write and writes nothing', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'sb-measure-'));
  try {
    const lines: string[] = [];
    const ctx = { root: dir, args: ['page.html'], options: { propose: true, shots: 'shots', width: '390', theme: 'light' }, json: false, dryRun: true, out: (l = '') => { lines.push(l); }, checks: () => { throw new Error('unused'); } };
    const r = await measureCommand.run(ctx);
    assert.deepEqual(r.changed, ['shots/390-light.png', PROPOSAL_OUT]);
    assert.ok(!existsSync(join(dir, 'shots')) && !existsSync(join(dir, 'generated')));
    const bad = await measureCommand.run({ ...ctx, dryRun: false, options: { width: '12' } });
    assert.match(String(bad.errors?.[0]?.msg), /expected whole pixel widths/);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
