import { PROPOSAL_OUT, measure, writeReferenceProposal } from '../../commands/measure.mjs';
import type { Command, OptionSpecs } from '../types.mjs';

const THEMES = new Set(['light', 'dark']);
const options = {
  width: { type: 'string', value: '<px,...>', description: 'Viewport widths to render (default 390,1440)' },
  theme: { type: 'string', value: '<light,dark>', description: 'Color schemes to emulate (default light,dark)' },
  shots: { type: 'string', value: '<dir>', description: 'Also save a full-page screenshot per width and theme into this folder' },
  propose: { type: 'boolean', description: `Also write ${PROPOSAL_OUT}: the reference's values as candidate foundations (nothing is applied)` },
} satisfies OptionSpecs;

export default {
  name: 'measure',
  group: 'quality',
  summary: 'Render a page in Chromium and report what it shows: type styles, colors and their roles, contrast against the real background, spacing, near-miss edges, sideways overflow and what causes it, fonts that fail to load, and motion. Writes files only with --shots or --propose.',
  args: [{ name: 'target', required: true, description: 'An http(s) URL or an HTML file, relative to the current folder' }],
  options,
  examples: ['sketchbook measure preview.html', 'sketchbook measure https://example.com --width 1440 --theme light --json', 'sketchbook measure https://example.com --propose'],
  mutates: true,
  project: false,
  dryRun: true,
  async run({ root, args, options, dryRun, out }) {
    const target = args[0] ?? '';
    const widths = (options.width ?? '390,1440').split(',').map((w) => Number(w.trim()));
    if (!widths.length || widths.some((w) => !Number.isInteger(w) || w < 200 || w > 4000)) return { errors: [{ msg: `--width ${options.width}: expected whole pixel widths between 200 and 4000`, fix: 'Pass widths such as --width 390,1440.' }] };
    const themes = (options.theme ?? 'light,dark').split(',').map((t) => t.trim());
    if (themes.some((t) => !THEMES.has(t))) return { errors: [{ msg: `--theme ${options.theme}: expected light, dark or both`, fix: 'Pass --theme light, --theme dark or --theme light,dark.' }] };
    const planned = [...(options.shots ? widths.flatMap((w) => themes.map((t) => `${options.shots}/${w}-${t}.png`)) : []), ...(options.propose ? [PROPOSAL_OUT] : [])];
    if (dryRun) { out(planned.length ? `Would measure ${target} and write ${planned.join(', ')}` : `Would measure ${target}; nothing is written without --shots or --propose.`); return { changed: planned }; }
    const report = await measure(root, target, { widths, themes: themes as ('light' | 'dark')[], ...(options.shots ? { shots: options.shots } : {}) });
    const changed = options.shots ? planned.filter((p) => p.endsWith('.png')) : [];
    if (options.propose) changed.push(writeReferenceProposal(root, report));
    out(`${target}: measured at ${report.viewports.map((v) => v.viewport).join(', ')}.`);
    if (!report.findings.length) out('No measured issues. This does not judge hierarchy, content or taste.');
    for (const f of report.findings) out(`- [${f.label}] ${f.msg}${f.where.length ? ` Where: ${f.where.join('; ')}.` : ''} (${f.viewport})`);
    for (const v of report.viewports) {
      const est = v.contrast.filter((c) => c.label === 'estimated').length;
      if (est) out(`${v.viewport}: ${est} contrast pair(s) estimated, not measured (see --json).`);
    }
    if (changed.length) out(`Wrote ${changed.join(', ')}.`);
    return { changed, data: report, ...(options.propose ? { next: 'Review the reference proposal with the foundations skill; nothing is applied until you choose values.' } : {}) };
  },
} satisfies Command<typeof options>;
