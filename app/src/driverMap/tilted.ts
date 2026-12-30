import { distanceKm, type Position } from '../tracking/trip';
import { bearing } from '../reports/reports';
import { away, M_PER_DEGREE, type Camera } from './driving';

type Point = { x: number; y: number };
/** Where a place is on the screen, in points. Null for one that is behind the camera. */
export type Place = (at: Position) => Point | null;
type Size = { width: number; height: number };
/** The part of the screen that no button or panel covers, and how large the screen is. */
export type Free = Size & { top: number; bottom: number };

/** Apple's camera sees this much from the top to the bottom of the screen. */
const HALF_VIEW = Math.tan((15 * Math.PI) / 180);
/**
 * How far the map leans while nobody drives, by how far away its centre may be, in metres. Apple allows no
 * more from there, and lays it flat by itself in the end, which would move what is on it.
 */
const LEANS = [
  { within: 3000, pitch: 55 },
  { within: 90_000, pitch: 35 },
  { within: Infinity, pitch: 0 },
];
/** Apple puts the centre between the clock and the home bar, which is this much under the middle. */
const LOWER = 12;
/** How much of a pin has to be under the buttons. */
const PIN = 60;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** How much a flat map would show from this height, in degrees of latitude. */
export const shownBy = ({ altitude }: Pick<Camera, 'altitude'>) =>
  (altitude * 2 * HALF_VIEW) / M_PER_DEGREE;

/** Where places would be on the screen, before the map can tell with `placeFrom`. */
export function onScreen(
  { center, heading, pitch, altitude }: Camera,
  { width, height }: Size,
): Place {
  const far = height / 2 / HALF_VIEW;
  const [turn, lean] = [radians(heading), radians(pitch)];
  const narrow = Math.cos(radians(center.latitude));
  // The altitude is above the ground, and the camera looks at the centre along a slope.
  const distance = altitude / Math.cos(lean);
  return ({ latitude, longitude }) => {
    const north = (latitude - center.latitude) * M_PER_DEGREE;
    const east = (longitude - center.longitude) * M_PER_DEGREE * narrow;
    const ahead = north * Math.cos(turn) + east * Math.sin(turn);
    const right = east * Math.cos(turn) - north * Math.sin(turn);
    const depth = distance + ahead * Math.sin(lean);
    if (depth < distance * 0.05) return null;
    return {
      x: width / 2 + (far * right) / depth,
      y: height / 2 + LOWER - (far * ahead * Math.cos(lean)) / depth,
    };
  };
}

/**
 * The same from four points of the screen and the places the map says are there. Flat ground is seen in
 * perspective, which four points settle, however far the map leans or whatever Apple changed of it.
 */
export function placeFrom(seen: readonly { point: Point; at: Position }[]): Place | null {
  const { at: zero } = seen[0];
  const metres = ({ latitude, longitude }: Position) => [
    ((longitude - zero.longitude) * M_PER_DEGREE * Math.cos(radians(zero.latitude))) / 1000,
    ((latitude - zero.latitude) * M_PER_DEGREE) / 1000,
  ];
  // x = (a·e + b·n + c) / (g·e + h·n + 1), and y the same with d, e and f.
  const rows = seen.flatMap(({ point: { x, y }, at }) => {
    const [e, n] = metres(at);
    return [
      [e, n, 1, 0, 0, 0, -x * e, -x * n, x],
      [0, 0, 0, e, n, 1, -y * e, -y * n, y],
    ];
  });
  const found = solve(rows);
  if (!found) return null;
  const [a, b, c, d, e, f, g, h] = found;
  return (at) => {
    const [east, north] = metres(at);
    const depth = g * east + h * north + 1;
    if (depth < 0.02) return null;
    return { x: (a * east + b * north + c) / depth, y: (d * east + e * north + f) / depth };
  };
}

/** Gauss's elimination. Each row ends with what it adds up to. */
function solve(rows: number[][]): number[] | null {
  const left = rows.map((row) => [...row]);
  for (let i = 0; i < left.length; i++) {
    const best = left.reduce(
      (most, row, k) => (k > i && Math.abs(row[i]) > Math.abs(left[most][i]) ? k : most),
      i,
    );
    [left[i], left[best]] = [left[best], left[i]];
    const by = left[i][i];
    if (!(Math.abs(by) > 1e-9)) return null;
    left[i] = left[i].map((value) => value / by);
    for (let k = 0; k < left.length; k++) {
      const times = left[k][i];
      if (k !== i) left[k] = left[k].map((value, j) => value - times * left[i][j]);
    }
  }
  return left.map((row) => row[left.length]);
}

/** The most that a map leans, given how far away its centre is then. */
const leaning = (distance: (lean: number) => number) =>
  LEANS.find(({ within, pitch }) => distance(radians(pitch)) <= within)!.pitch;

/** Looks at a place from the south, with it in the middle of what the buttons and the panel leave free. */
export function cameraOver(at: Position, { height, top, bottom }: Free, shown = 0.007): Camera {
  const altitude = (shown * M_PER_DEGREE) / (2 * HALF_VIEW);
  const pitch = leaning((lean) => altitude / Math.cos(lean));
  const lean = radians(pitch);
  const far = height / 2 / HALF_VIEW;
  const up = (bottom - top) / 2 + LOWER;
  const ahead = (up * altitude) / Math.cos(lean) / (far * Math.cos(lean) - up * Math.sin(lean));
  return { center: away(at, 0, -ahead), heading: 0, pitch, altitude };
}

/** Where the driver and the place they go to stand in the free part of the screen, from its top. */
const STANDS = { here: 0.83, there: 0.3 };
/** Closer than this the streets would be all there is. */
const LOWEST = 1100;

/**
 * Looks from behind the driver at a place, as the driving view does: the driver below, the place above,
 * and as close as both allow, so that not every side street is drawn.
 */
export function towards(here: Position, there: Position, free: Free): Camera {
  const heading = bearing(here, there);
  const far = free.height / 2 / HALF_VIEW;
  const room = free.height - free.top - free.bottom;
  const metres = distanceKm(here, there) * 1000;
  // How far ahead of the centre a point of the screen is, for a camera one metre away from the centre.
  const ahead = (share: number, lean: number) => {
    const up = (free.height / 2 + LOWER - free.top - room * share) / far;
    return up / (Math.cos(lean) - up * Math.sin(lean));
  };
  const altitudeAt = (lean: number) => {
    const between = ahead(STANDS.there, lean) - ahead(STANDS.here, lean);
    return Math.max(LOWEST, (metres / between) * Math.cos(lean));
  };
  const pitch = leaning((lean) => altitudeAt(lean) / Math.cos(lean));
  const altitude = altitudeAt(radians(pitch));
  const back = (ahead(STANDS.here, radians(pitch)) * altitude) / Math.cos(radians(pitch));
  return { center: away(here, heading, -back), heading, pitch, altitude };
}

/** Whether the pin of a place can be seen between the buttons above and the panel below. */
export function inView(at: Position, place: Place, { width, height, top, bottom }: Free) {
  const point = place(at);
  return (
    !!point &&
    Math.abs(point.x - width / 2) < width * 0.42 &&
    point.y > top + PIN &&
    point.y < height - bottom
  );
}
