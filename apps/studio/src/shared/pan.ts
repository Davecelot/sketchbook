export function clampPan(
  panX: number,
  panY: number,
  width: number,
  height: number,
  zoom: number,
  keep = 64,
): { panX: number; panY: number } {
  const scaledW = Math.max(keep, width * zoom);
  const scaledH = Math.max(keep, height * zoom);
  return {
    panX: Math.min(keep, Math.max(keep - scaledW, panX)),
    panY: Math.min(keep, Math.max(keep - scaledH, panY)),
  };
}
