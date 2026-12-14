import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { isSketchbookPage, pageOutlineMisses } from '../../lib/page-outline.mjs';
import { readJsonSync } from '../../lib/files.mjs';
import type { Command } from '../types.mjs';

export default {
  name: 'audit-page',
  group: 'quality',
  summary: 'Check a page for a level-one heading and a main landmark. This checks page structure only.',
  args: [{ name: 'file', required: true, description: 'HTML file to check, relative to the current project' }],
  options: {},
  examples: ['sketchbook audit-page preview.html', 'sketchbook audit-page preview.html --json'],
  mutates: false,
  dryRun: false,
  run({ root, args, out }) {
    const file = args[0] ?? '';
    if (!/\.html?$/i.test(file)) return { errors: [{ file, msg: 'Expected an HTML file.', fix: 'Pass a .html or .htm file.' }] };
    const html = readFileSync(resolve(root, file), 'utf8');
    const prefix = readJsonSync<{ prefix?: string }>(resolve(root, 'harness.config.json'))?.prefix ?? 'sb';
    const checked = isSketchbookPage(html, prefix);
    const misses = pageOutlineMisses(html, prefix);
    const skipped = `${file}: skipped; expected a complete HTML page containing a <${prefix}-...> element.`;
    if (!checked) out(skipped);
    else if (!misses.length) out(`${file}: no page-outline issues found. This is not a full accessibility audit.`);
    return { data: { file, checked, misses }, warnings: checked ? [] : [skipped], errors: misses.map((msg) => ({ file, msg, fix: 'Add the missing heading or main landmark, then run a browser accessibility audit.' })) };
  },
} satisfies Command;
