import type { Position } from '../tracking/trip';

/** More than this can't be told apart at the size it is drawn. */
const MOST_POINTS = 160;

/**
 * A route as a line that fits a box, north up and with its true proportions. Null when there are too
 * few points, or all in one place.
 */
export function routeLine(points: readonly Position[], width: number, height: number, pad: number) {
  if (points.length < 2) return null;
  const every = Math.max(1, Math.ceil(points.length / MOST_POINTS));
  const kept = points.filter((_, i) => i % every === 0 || i === points.length - 1);
  // A degree of longitude gets shorter away from the equator.
  const narrow = Math.cos((kept[0].latitude * Math.PI) / 180);
  const xs = kept.map((p) => p.longitude * narrow);
  const ys = kept.map((p) => -p.latitude);
  const [left, right] = [Math.min(...xs), Math.max(...xs)];
  const [above, below] = [Math.min(...ys), Math.max(...ys)];
  const extent = Math.max(right - left, below - above);
  if (extent < 1e-5) return null;
  const scale = Math.min(
    (width - 2 * pad) / Math.max(right - left, 1e-9),
    (height - 2 * pad) / Math.max(below - above, 1e-9),
  );
  const round = (n: number) => Math.round(n * 10) / 10;
  const line = kept.map((_, i) => ({
    x: round(width / 2 + (xs[i] - (left + right) / 2) * scale),
    y: round(height / 2 + (ys[i] - (above + below) / 2) * scale),
  }));
  return {
    d: line.map(({ x, y }, i) => (i ? 'L' : 'M') + x + ' ' + y).join(''),
    start: line[0],
    end: line[line.length - 1],
  };
}
