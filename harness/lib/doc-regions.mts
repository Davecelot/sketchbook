export const startMarker = (kind: string, label: string): string => `<!-- ${kind}:generated:${label} start -->`;
export const endMarker = (kind: string, label: string): string => `<!-- ${kind}:generated:${label} end -->`;
export const block = (kind: string, label: string, region: string): string => `${startMarker(kind, label)}\n${region}\n${endMarker(kind, label)}`;

export const cell = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\|/g, '\\|').replace(/\n+/g, ' ').trim();

export const mdTable = (head: string[], rows: string[][]): string | null => {
  if (!rows.length) return null;
  const line = (cols: string[]) => `| ${cols.map(cell).join(' | ')} |`;
  return [line(head), line(head.map(() => '---')), ...rows.map(line)].join('\n');
};

// null: no markers; '': unmatched, out of order, or duplicated (a second block would go unchecked).
export function extractRegion(md: string, kind: string, label: string): string | null {
  const start = startMarker(kind, label);
  const end = endMarker(kind, label);
  if (!md.includes(start) && !md.includes(end)) return null;
  const at = md.indexOf(start);
  const close = md.indexOf(end);
  if (at === -1 || close === -1 || close < at) return '';
  if (md.indexOf(start, at + 1) !== -1 || md.indexOf(end, close + 1) !== -1) return '';
  return md.slice(at + start.length, close).trim();
}

export const malformed = (kind: string, label: string): string => `unmatched, duplicated or out-of-order ${kind}:generated:${label} markers`;
const MALFORMED_FIX = 'Leave exactly one start marker and one end marker, in that order, around the generated text (keep the team prose outside them), then regenerate.';

// null when the markers are absent, so the caller adopts. A broken pair throws instead of guessing where the
// generated text ends: guessing is how team prose next to the region gets replaced.
export function replaceRegion(md: string, kind: string, label: string, region: string): string | null {
  const found = extractRegion(md, kind, label);
  if (found === null) return null;
  if (found === '') throw Object.assign(new Error(malformed(kind, label)), { fix: MALFORMED_FIX });
  const at = md.indexOf(startMarker(kind, label));
  const end = endMarker(kind, label);
  return `${md.slice(0, at)}${block(kind, label, region)}${md.slice(md.indexOf(end) + end.length)}`;
}

// The check verdict for one region; `adopt` says whether a file without the markers must have them.
export function regionIssue(md: string, kind: string, label: string, region: string, { from, adopt }: { from: string; adopt: boolean }): string | null {
  const found = extractRegion(md, kind, label);
  if (found === null) return adopt ? `${label} section is not generated from ${from}` : null;
  if (found === '') return malformed(kind, label);
  return found === region.trim() ? null : `generated ${label} region differs from ${from}`;
}
