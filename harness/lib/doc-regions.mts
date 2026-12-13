export const startMarker = (kind: string, label: string): string => `<!-- ${kind}:generated:${label} start -->`;
export const endMarker = (kind: string, label: string): string => `<!-- ${kind}:generated:${label} end -->`;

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
