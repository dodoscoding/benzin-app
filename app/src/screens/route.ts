import { distanceKm, type Position, type RoutePoint } from '../tracking/trip';

/** More than this can't be told apart on a phone's map. */
const MOST_POINTS = 400;

/** The route with fewer points, always with its first and last. */
export function thinned(points: readonly RoutePoint[], most = MOST_POINTS): RoutePoint[] {
  const every = Math.max(1, Math.ceil(points.length / most));
  return points.filter((_, i) => i % every === 0 || i === points.length - 1);
}

/** What covers the edges of a map, in points of the screen. */
export type Edges = { top: number; right: number; bottom: number; left: number };

/** No closer than this, so that a trip around the block still shows where it was. */
const LEAST_DEGREES = 0.006;

/** The part of the world that shows all points in the uncovered middle of a map. Null without any. */
export function regionFor(
  points: readonly Position[],
  { width, height, edges }: { width: number; height: number; edges: Edges },
) {
  if (!points.length) return null;
  let [south, north, west, east] = [90, -90, 180, -180];
  for (const { latitude, longitude } of points) {
    south = Math.min(south, latitude);
    north = Math.max(north, latitude);
    west = Math.min(west, longitude);
    east = Math.max(east, longitude);
  }
  const middle = (south + north) / 2;
  // A degree of longitude gets shorter away from the equator.
  const narrow = Math.cos((middle * Math.PI) / 180);
  /** Degrees of latitude in one point of the screen. */
  const scale = Math.max(
    Math.max(north - south, LEAST_DEGREES) / (height - edges.top - edges.bottom),
    ((east - west) * narrow) / (width - edges.left - edges.right),
  );
  return {
    latitude: middle + ((edges.top - edges.bottom) / 2) * scale,
    longitude: (west + east) / 2 - (((edges.left - edges.right) / 2) * scale) / narrow,
    latitudeDelta: height * scale,
    longitudeDelta: (width * scale) / narrow,
  };
}

/** Google Maps takes at most nine points between the start and the end. */
const BETWEEN = 9;

/**
 * The address that opens a trip in Google Maps, or on its page without the app. It needs no key. Google
 * finds the way by itself, so points along the trip keep it on the road that was driven. Null without
 * a route.
 */
export function googleMapsUrl(points: readonly Position[]): string | null {
  if (points.length < 2) return null;
  const text = ({ latitude, longitude }: Position) =>
    `${latitude.toFixed(5)},${longitude.toFixed(5)}`;
  const along = [0];
  for (let i = 1; i < points.length; i++) {
    along.push(along[i - 1] + distanceKm(points[i - 1], points[i]));
  }
  const whole = along[along.length - 1];
  // Points close together would only add detours.
  const count = Math.min(BETWEEN, Math.floor(whole / 2));
  const between = Array.from({ length: count }, (_, i) => {
    const wanted = (whole * (i + 1)) / (count + 1);
    return text(points[along.findIndex((km) => km >= wanted)]);
  });
  const waypoints = between.length ? `&waypoints=${between.join('%7C')}` : '';
  return (
    'https://www.google.com/maps/dir/?api=1&travelmode=driving' +
    `&origin=${text(points[0])}&destination=${text(points[points.length - 1])}${waypoints}`
  );
}

/** More than this can't be told apart at the size it is drawn. */
const DRAWN_POINTS = 160;

/**
 * A route as a line that fits a box, north up and with its true proportions. Null when there are too
 * few points, or all in one place.
 */
export function routeLine(points: readonly Position[], width: number, height: number, pad: number) {
  if (points.length < 2) return null;
  const every = Math.max(1, Math.ceil(points.length / DRAWN_POINTS));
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
