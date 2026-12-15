/// <reference lib="dom" />
// Values are labeled "measured" only when they come from the rendered page; anything the browser cannot settle
// (text over an image or gradient, translucent layers, cross-origin stylesheets) is "estimated" with the reason.
import { existsSync, mkdirSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { hexToRgb, rgbToHex, rgbToOklch, wcagRatio } from '../lib/color.mjs';
import { toHex } from './tokens-import.mjs';
import { buildProposal, oklabDistance, spacingBase, writeProposal } from './audit-css.mjs';
import type { Use, ValueUses } from './audit-css.mjs';

export const PROPOSAL_OUT = 'generated/import/reference.proposal.json';
const NEAR_DUPLICATE = 0.02;
// Warm whites and tinted greys sit near 0.035 OKLCH chroma; real accents start well above 0.05.
const CHROMATIC = 0.05;
const NEIGHBOUR = 240;
const MOTION_LIMIT_MS = 300;

type Bg = 'solid' | 'translucent' | 'image';
interface Tally { count: number; examples: string[] }
interface RawText { label: string; interactive: boolean; family: string; size: number; weight: number; lineHeight: string; color: string; chars: number; bg: string; bgKind: Bg; overlays: string[]; opacity: number; x: number; y: number; align: string }
interface Raw {
  page: { width: number; height: number };
  overflow: { label: string; right: number }[];
  bodySize: number;
  texts: RawText[];
  fills: { color: string; area: number }[];
  spacing: Record<string, Tally>;
  radii: Record<string, Tally>;
  shadows: Record<string, Tally>;
  motion: Record<string, Tally>;
  families: { family: string; rendered: boolean }[];
  reducedMotionRule: boolean;
  focusVisibleRule: boolean;
  unreadableSheets: number;
  interactiveCount: number;
}

const COLLECT = (): Raw => {
  const GENERIC = /^(serif|sans-serif|monospace|cursive|fantasy|system-ui|ui-sans-serif|ui-serif|ui-monospace|ui-rounded|emoji|math|fangsong|inherit|initial)$/i;
  const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'HEAD', 'TITLE', 'META', 'LINK']);
  const tally = (map: Record<string, Tally>, key: string, example: string): void => {
    const e = map[key] ?? (map[key] = { count: 0, examples: [] });
    e.count++;
    if (e.examples.length < 3 && !e.examples.includes(example)) e.examples.push(example);
  };
  const alpha = (c: string): number => {
    if (c === 'transparent') return 0;
    const m = /rgba\([^)]*,\s*([\d.]+)\)$/.exec(c) ?? /\/\s*([\d.]+)(%?)\s*\)$/.exec(c);
    if (!m) return 1;
    return m[2] === '%' ? Number(m[1]) / 100 : Number(m[1]);
  };
  const px = (v: string): number => (v.endsWith('px') ? Number.parseFloat(v) : Number.NaN);
  const labelOf = (el: Element): string => {
    const cls = el.classList[0] ? `.${el.classList[0]}` : '';
    const text = (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 32);
    return `${el.tagName.toLowerCase()}${cls}${text ? ` "${text}"` : ''}`;
  };
  // Translucent layers are collected on the way up and composited in Node over the first opaque color beneath them.
  const background = (el: Element): { bg: string; bgKind: Bg; overlays: string[]; opacity: number } => {
    let opacity = 1;
    for (let n: Element | null = el; n; n = n.parentElement) opacity *= Number(getComputedStyle(n).opacity);
    const overlays: string[] = [];
    for (let n: Element | null = el; n; n = n.parentElement) {
      const cs = getComputedStyle(n);
      if (cs.backgroundImage !== 'none') return { bg: cs.backgroundColor, bgKind: 'image', overlays, opacity };
      const a = alpha(cs.backgroundColor);
      if (a >= 1) return { bg: cs.backgroundColor, bgKind: overlays.length ? 'translucent' : 'solid', overlays, opacity };
      if (a > 0) overlays.push(cs.backgroundColor);
    }
    return { bg: 'rgb(255, 255, 255)', bgKind: overlays.length ? 'translucent' : 'solid', overlays, opacity };
  };
  const out: Raw = { page: { width: document.documentElement.scrollWidth, height: document.documentElement.scrollHeight }, overflow: [], bodySize: px(getComputedStyle(document.body).fontSize), texts: [], fills: [], spacing: {}, radii: {}, shadows: {}, motion: {}, families: [], reducedMotionRule: false, focusVisibleRule: false, unreadableSheets: 0, interactiveCount: 0 };
  const families = new Set<string>();
  const wide: { el: Element; label: string; right: number }[] = [];
  for (const el of Array.from(document.body.querySelectorAll('*'))) {
    if (SKIP.has(el.tagName)) continue;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (cs.display === 'none' || cs.visibility === 'hidden' || r.width === 0 || r.height === 0) continue;
    const label = labelOf(el);
    if (r.right > window.innerWidth + 1) wide.push({ el, label, right: Math.round(r.right) });
    if (el.matches('a[href],button,[role=button],[role=link],input,select,textarea,summary')) out.interactiveCount++;
    const chars = Array.from(el.childNodes).filter((n) => n.nodeType === Node.TEXT_NODE).reduce((s, n) => s + (n.textContent ?? '').trim().length, 0);
    if (chars > 0) {
      const family = (cs.fontFamily.split(',')[0] ?? '').trim().replace(/^["']|["']$/g, '');
      if (family && !GENERIC.test(family)) families.add(family);
      out.texts.push({ label, interactive: Boolean(el.closest('a[href],button,[role=button],[role=link],summary')), family, size: px(cs.fontSize), weight: Number(cs.fontWeight), lineHeight: cs.lineHeight, color: cs.color, chars, ...background(el), x: Math.round((r.left + window.scrollX) * 2) / 2, y: Math.round(r.top + window.scrollY), align: cs.textAlign });
    }
    if (alpha(cs.backgroundColor) > 0) out.fills.push({ color: cs.backgroundColor, area: Math.round(r.width * r.height) });
    for (const p of ['padding-top', 'padding-right', 'padding-bottom', 'padding-left', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left', 'row-gap', 'column-gap']) {
      const v = px(cs.getPropertyValue(p));
      // A block margin equal to the font size is the browser's default 1em, not a spacing decision.
      if (v > 0 && !(p.startsWith('margin') && v === px(cs.fontSize))) tally(out.spacing, String(Math.round(v * 100) / 100), `${label} ${p}`);
    }
    for (const p of ['border-top-left-radius', 'border-top-right-radius', 'border-bottom-right-radius', 'border-bottom-left-radius']) {
      const v = px(cs.getPropertyValue(p));
      if (v > 0) tally(out.radii, String(v), label);
    }
    if (cs.boxShadow !== 'none') tally(out.shadows, cs.boxShadow, label);
    const durations = cs.transitionDuration.split(',').map((d) => Number.parseFloat(d) * (d.trim().endsWith('ms') ? 1 : 1000));
    const longest = Math.max(...durations);
    if (longest > 0) tally(out.motion, `${Math.round(longest)}|${cs.transitionTimingFunction}`, label);
  }
  // The innermost elements past the edge are the ones to fix; their ancestors only inherit the width.
  out.overflow = wide.filter((w) => !wide.some((o) => o.el !== w.el && w.el.contains(o.el))).sort((a, b) => b.right - a.right).slice(0, 3).map(({ label, right }) => ({ label, right }));
  const ctx = document.createElement('canvas').getContext('2d');
  const probe = 'mmmmmmmmmmlli1WQ@#%';
  const width = (font: string): number => { if (!ctx) return 0; ctx.font = `72px ${font}`; return ctx.measureText(probe).width; };
  for (const family of families) out.families.push({ family, rendered: width(`"${family}", monospace`) !== width('monospace') || width(`"${family}", serif`) !== width('serif') });
  const visit = (rules: CSSRuleList): void => {
    for (const rule of Array.from(rules)) {
      if (rule instanceof CSSMediaRule && /prefers-reduced-motion/.test(rule.conditionText)) out.reducedMotionRule = true;
      if (rule instanceof CSSStyleRule && rule.selectorText.includes(':focus-visible')) out.focusVisibleRule = true;
      if ('cssRules' in rule && rule.cssRules) visit(rule.cssRules as CSSRuleList);
    }
  };
  for (const sheet of Array.from(document.styleSheets)) {
    try { visit(sheet.cssRules); } catch { out.unreadableSheets++; }
  }
  return out;
};

export interface Finding { kind: string; label: 'measured' | 'estimated'; msg: string; where: string[]; viewport: string }
export interface ContrastRow { color: string; background: string; ratio: number | null; min: number; pass: boolean | null; label: 'measured' | 'estimated'; note?: string; chars: number; where: string[] }
export interface ViewportDigest {
  viewport: string;
  width: number;
  theme: 'light' | 'dark';
  page: { width: number; height: number };
  bodySize: number;
  typeStyles: { family: string; size: number; weight: number; lineHeight: string; chars: number; where: string[] }[];
  textColors: { color: string; chars: number; interactiveChars: number; where: string[] }[];
  fills: { color: string; area: number }[];
  contrast: ContrastRow[];
  spacing: { base: number; fit: number; values: { value: number; count: number; where: string[] }[] };
  radii: { value: number; count: number }[];
  shadows: { value: string; count: number }[];
  motion: { ms: number; easing: string; count: number; where: string[] }[];
  fonts: { family: string; rendered: boolean }[];
  reducedMotionRule: boolean;
  focusVisibleRule: boolean;
  unreadableSheets: number;
}
export interface MeasureReport { target: string; viewports: ViewportDigest[]; findings: Finding[] }

const hex6 = (c: string): string | null => toHex(c)?.slice(0, 7) ?? null;
// Overlays are listed innermost first, so they are painted from the last one inward.
function composite(base: string, overlays: string[]): string {
  let { r, g, b } = hexToRgb(hex6(base) ?? '#FFFFFF');
  for (const o of [...overlays].reverse()) {
    const h = toHex(o);
    if (!h) continue;
    const a = h.length === 9 ? Number.parseInt(h.slice(7), 16) / 255 : 1;
    const top = hexToRgb(h.slice(0, 7));
    r = top.r * a + r * (1 - a); g = top.g * a + g * (1 - a); b = top.b * a + b * (1 - a);
  }
  return rgbToHex({ r, g, b });
}
const oklch = (hex: string) => rgbToOklch(hexToRgb(hex));
const round = (n: number, d = 2): number => Math.round(n * 10 ** d) / 10 ** d;
const isLarge = (t: RawText): boolean => t.size >= 24 || (t.size >= 18.66 && t.weight >= 700);
const overshoots = (easing: string): boolean => {
  const m = /cubic-bezier\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)/.exec(easing);
  if (!m) return false;
  const [y1, y2] = [Number(m[2]), Number(m[4])];
  return y1 < 0 || y1 > 1 || y2 < 0 || y2 > 1;
};

function group<T>(items: T[], key: (t: T) => string): Map<string, T[]> {
  const m = new Map<string, T[]>();
  for (const it of items) { const k = key(it); m.set(k, [...(m.get(k) ?? []), it]); }
  return m;
}
const where = (texts: RawText[], n = 3): string[] => [...new Set(texts.map((t) => t.label))].slice(0, n);

export function analyze(raw: Raw, width: number, theme: 'light' | 'dark'): { digest: ViewportDigest; findings: Finding[] } {
  const viewport = `${width}px ${theme}`;
  const findings: Finding[] = [];
  const texts = raw.texts.filter((t) => hex6(t.color));
  const typeStyles = [...group(texts, (t) => `${t.family}|${t.size}|${t.weight}|${t.lineHeight}`).values()]
    .map((g) => ({ family: g[0]!.family, size: g[0]!.size, weight: g[0]!.weight, lineHeight: g[0]!.lineHeight, chars: g.reduce((s, t) => s + t.chars, 0), where: where(g) }))
    .sort((a, b) => b.chars - a.chars);
  const textColors = [...group(texts, (t) => hex6(t.color)!).entries()]
    .map(([color, g]) => ({ color, chars: g.reduce((s, t) => s + t.chars, 0), interactiveChars: g.filter((t) => t.interactive).reduce((s, t) => s + t.chars, 0), where: where(g) }))
    .sort((a, b) => b.chars - a.chars);

  for (const [color, g] of group(texts, (t) => hex6(t.color)!)) {
    if (oklch(color).C < CHROMATIC) continue;
    const links = g.filter((t) => t.interactive), plain = g.filter((t) => !t.interactive);
    if (links.length && plain.length) findings.push({ kind: 'color-role', label: 'measured', viewport, msg: `${color} marks interactive text and also non-interactive text, so it stops signalling what can be pressed.`, where: [...where(links, 2), ...where(plain, 3)] });
  }

  const contrast: ContrastRow[] = [];
  for (const g of group(texts, (t) => `${hex6(t.color)}|${t.bg}|${t.overlays.join('+')}|${t.bgKind}|${isLarge(t)}|${t.opacity < 1}`).values()) {
    const t = g[0]!;
    const color = hex6(t.color)!, bg = composite(t.bg, t.overlays), min = isLarge(t) ? 3 : 4.5;
    const chars = g.reduce((s, x) => s + x.chars, 0);
    if (t.bgKind === 'image') { contrast.push({ color, background: 'image or gradient', ratio: null, min, pass: null, label: 'estimated', note: 'text sits on an image or gradient; check the lightest area behind it', chars, where: where(g) }); continue; }
    const ratio = round(wcagRatio(color, bg));
    const label = t.bgKind === 'solid' && t.opacity >= 1 ? 'measured' : 'estimated';
    const note = label === 'estimated' ? (t.opacity < 1 ? 'element is partly transparent' : 'translucent layers composited over the color beneath') : undefined;
    contrast.push({ color, background: bg, ratio, min, pass: ratio >= min, label, ...(note ? { note } : {}), chars, where: where(g) });
    if (ratio < min) findings.push({ kind: 'contrast', label, viewport, msg: `${color} on ${bg} is ${ratio}:1, below ${min}:1 for ${isLarge(t) ? 'large' : 'body-size'} text${note ? ` (${note})` : ''}.`, where: where(g) });
  }
  contrast.sort((a, b) => Number(a.pass ?? true) - Number(b.pass ?? true) || (a.ratio ?? 99) - (b.ratio ?? 99));

  const colors = [...new Set([...textColors.map((c) => c.color), ...raw.fills.map((f) => hex6(f.color)).filter((h): h is string => Boolean(h))])];
  for (let i = 0; i < colors.length; i++) for (let j = i + 1; j < colors.length; j++) {
    const [a, b] = [colors[i]!, colors[j]!];
    if (oklabDistance(oklch(a), oklch(b)) < NEAR_DUPLICATE) findings.push({ kind: 'near-duplicate', label: 'measured', viewport, msg: `${a} and ${b} are nearly the same color; one is probably a drifted copy of the other.`, where: [] });
  }

  const spaceUses: [number, Use][] = Object.entries(raw.spacing).map(([v, t]) => [Number(v), { count: t.count, files: new Set<string>() }]);
  const grid = spacingBase(spaceUses.sort((a, b) => a[0] - b[0]));
  const spacingValues = Object.entries(raw.spacing).map(([v, t]) => ({ value: Number(v), count: t.count, where: t.examples })).sort((a, b) => a.value - b.value);
  // A page on a 1–2 px base still reads in 4 px steps; there only odd values count as slips (14 px is a choice, 23 px is not).
  const step = Math.max(grid.base, 4);
  for (const s of spacingValues) {
    const nearest = Math.round(s.value / step) * step;
    const gap = round(Math.abs(s.value - nearest));
    const slip = grid.base >= 4 || s.value % 2 !== 0;
    if (gap > 0 && gap <= 1 && nearest > 0 && slip) findings.push({ kind: 'near-miss-spacing', label: 'measured', viewport, msg: `${s.value}px spacing is ${gap}px from ${nearest}px on a ${step}px rhythm; it reads as a slip, not a choice.`, where: s.where });
  }

  const lefts = [...group(texts.filter((t) => /^(left|start)$/.test(t.align)), (t) => String(t.x)).entries()].map(([x, g]) => ({ x: Number(x), g })).sort((a, b) => a.x - b.x);
  for (let i = 1; i < lefts.length; i++) {
    const dx = lefts[i]!.x - lefts[i - 1]!.x;
    // Only blocks the eye compares: some pair of them sits within NEIGHBOUR px vertically.
    const near = lefts[i - 1]!.g.some((a) => lefts[i]!.g.some((b) => Math.abs(a.y - b.y) <= NEIGHBOUR));
    if (dx > 0 && dx <= 2 && near) findings.push({ kind: 'near-miss-edge', label: 'measured', viewport, msg: `Left edges at ${lefts[i - 1]!.x}px and ${lefts[i]!.x}px differ by ${dx}px; align them or separate them clearly.`, where: [...where(lefts[i - 1]!.g, 1), ...where(lefts[i]!.g, 1)] });
  }

  if (raw.page.width > width + 1) findings.push({ kind: 'overflow', label: 'measured', viewport, msg: `At ${width}px the page is ${raw.page.width}px wide, so it scrolls sideways.`, where: raw.overflow.map((o) => `${o.label} (right edge ${o.right}px)`) });
  for (const f of raw.families) if (!f.rendered) findings.push({ kind: 'font-fallback', label: 'measured', viewport, msg: `"${f.family}" is named first in a font stack but does not render; visitors see the fallback.`, where: where(texts.filter((t) => t.family === f.family)) });

  const motion = Object.entries(raw.motion).map(([k, t]) => { const [ms, easing] = k.split('|'); return { ms: Number(ms), easing: easing ?? '', count: t.count, where: t.examples }; });
  for (const m of motion) {
    if (m.ms > MOTION_LIMIT_MS) findings.push({ kind: 'motion-duration', label: 'measured', viewport, msg: `A ${m.ms}ms transition is longer than ${MOTION_LIMIT_MS}ms.`, where: m.where });
    if (overshoots(m.easing)) findings.push({ kind: 'motion-overshoot', label: 'measured', viewport, msg: `Easing ${m.easing} overshoots (bounce).`, where: m.where });
  }
  const sheetsNote = raw.unreadableSheets ? ` (${raw.unreadableSheets} stylesheet(s) could not be read)` : '';
  if (motion.length && !raw.reducedMotionRule) findings.push({ kind: 'reduced-motion', label: raw.unreadableSheets ? 'estimated' : 'measured', viewport, msg: `The page animates but has no prefers-reduced-motion rule${sheetsNote}.`, where: [] });
  if (raw.interactiveCount && !raw.focusVisibleRule) findings.push({ kind: 'focus-visible', label: raw.unreadableSheets ? 'estimated' : 'measured', viewport, msg: `No :focus-visible style; keyboard focus relies on browser defaults${sheetsNote}.`, where: [] });

  const digest: ViewportDigest = {
    viewport, width, theme, page: raw.page, bodySize: raw.bodySize, typeStyles, textColors,
    fills: [...group(raw.fills, (f) => hex6(f.color) ?? f.color).entries()].map(([color, g]) => ({ color, area: g.reduce((s, f) => s + f.area, 0) })).sort((a, b) => b.area - a.area),
    contrast, spacing: { base: grid.base, fit: grid.fit, values: spacingValues },
    radii: Object.entries(raw.radii).map(([v, t]) => ({ value: Number(v), count: t.count })).sort((a, b) => a.value - b.value),
    shadows: Object.entries(raw.shadows).map(([v, t]) => ({ value: v, count: t.count })).sort((a, b) => b.count - a.count),
    motion, fonts: raw.families, reducedMotionRule: raw.reducedMotionRule, focusVisibleRule: raw.focusVisibleRule, unreadableSheets: raw.unreadableSheets,
  };
  return { digest, findings };
}

export function targetUrl(root: string, target: string): string {
  if (/^https?:\/\//i.test(target) || target.startsWith('file:')) return target;
  const file = isAbsolute(target) ? target : resolve(root, target);
  if (!existsSync(file)) throw Object.assign(new Error(`${target}: no such file`), { fix: 'Pass an http(s) URL or an HTML file path.' });
  return pathToFileURL(file).href;
}

export interface MeasureOptions { widths: number[]; themes: ('light' | 'dark')[]; shots?: string }

export async function measure(root: string, target: string, { widths, themes, shots }: MeasureOptions): Promise<MeasureReport> {
  const url = targetUrl(root, target);
  let chromium: typeof import('@playwright/test').chromium;
  try { ({ chromium } = await import('@playwright/test')); } catch { throw Object.assign(new Error('Playwright is not installed.'), { fix: 'npm install -D @playwright/test, then npx playwright install chromium' }); }
  let browser;
  try { browser = await chromium.launch(); } catch { throw Object.assign(new Error('No Chromium for Playwright.'), { fix: 'npx playwright install chromium' }); }
  const viewports: ViewportDigest[] = [];
  const findings: Finding[] = [];
  try {
    for (const theme of themes) for (const width of widths) {
      const page = await browser.newPage({ viewport: { width, height: width < 600 ? 844 : 900 }, colorScheme: theme });
      try {
        await page.goto(url, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready.then(() => true));
        const { digest, findings: f } = analyze(await page.evaluate(COLLECT), width, theme);
        viewports.push(digest);
        findings.push(...f);
        if (shots) { mkdirSync(resolve(root, shots), { recursive: true }); await page.screenshot({ path: join(resolve(root, shots), `${width}-${theme}.png`), fullPage: true }); }
      } finally { await page.close(); }
    }
  } finally { await browser.close(); }
  for (const width of widths) {
    const [light, dark] = (['light', 'dark'] as const).map((t) => viewports.find((v) => v.width === width && v.theme === t));
    if (light && dark && JSON.stringify([light.textColors, light.fills]) === JSON.stringify([dark.textColors, dark.fills])) findings.push({ kind: 'theme', label: 'measured', viewport: `${width}px`, msg: 'Dark mode renders the same colors as light: the page has no prefers-color-scheme styles. This matters only if the product promises a dark theme.', where: [] });
  }
  const seen = new Map<string, Finding>();
  for (const f of findings) {
    const prior = seen.get(f.msg);
    if (!prior) seen.set(f.msg, { ...f });
    else if (!prior.viewport.split(', ').includes(f.viewport)) prior.viewport = `${prior.viewport}, ${f.viewport}`;
  }
  return { target, viewports, findings: [...seen.values()] };
}

// Rendered values feed the same proposal builder as audit-css; counts are characters (type, text color), area in
// 100 px² units (fills), and occurrences (spacing, radii, shadows), so the most visible values lead.
export function referenceProposal(report: MeasureReport) {
  const pick = report.viewports.find((v) => v.theme === 'light' && v.width >= 1000) ?? report.viewports[0];
  if (!pick) throw new Error('Nothing was measured.');
  const src = `${report.target} @ ${pick.viewport}`;
  const use = (count: number): Use => ({ count: Math.max(1, Math.round(count)), files: new Set([src]) });
  const uses: ValueUses = { colors: new Map(), sizes: new Map(), spaces: new Map(), radii: new Map(), shadows: new Map(), props: new Map(), rootSizes: new Map() };
  const add = <K,>(map: Map<K, Use>, key: K, count: number): void => { const prev = map.get(key); map.set(key, use((prev?.count ?? 0) + count)); };
  for (const c of pick.textColors) add(uses.colors, c.color, c.chars);
  for (const f of pick.fills) add(uses.colors, f.color, f.area / 100);
  for (const t of pick.typeStyles) add(uses.sizes, t.size, t.chars);
  if (pick.bodySize > 0) add(uses.rootSizes, pick.bodySize, 1);
  for (const s of pick.spacing.values) add(uses.spaces, s.value, s.count);
  for (const r of pick.radii) add(uses.radii, r.value, r.count);
  for (const s of pick.shadows) add(uses.shadows, s.value, s.count);
  const proposal = buildProposal(uses, [src], 'Proposal from sketchbook measure: values a rendered reference shows, weighted by how much of the page they cover, clustered into candidate foundations. Take scales and structure; the brand still decides its colors. Nothing is applied; review it with the foundations skill (import mode).');
  return {
    ...proposal,
    provenance: { target: report.target, viewport: pick.viewport, label: 'measured', fonts: pick.fonts, motion: pick.motion },
  };
}

export const writeReferenceProposal = (root: string, report: MeasureReport): string => writeProposal(root, referenceProposal(report), PROPOSAL_OUT);
