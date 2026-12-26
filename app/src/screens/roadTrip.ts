/**
 * The tutorial's drive: the camera of the garage photos (scripts/scenes), the way to the petrol
 * station and everything on the road that moves with it.
 */

/** The road scenes, in pixels. The wheels stand on the line at y 1290. */
export const PICTURE = { width: 1206, height: 1500 };
export const HORIZON = 949;
export const LENS = 3708;

export type View = { height: number; turn: number; near: number };
/** The photos are taken from a front corner, the drawn cars are seen from the side. */
export const views = {
  photo: { height: 1.06, turn: (54 * Math.PI) / 180, near: 11.6 },
  side: { height: 1.37, turn: 0, near: 14.9 },
};

const across = ({ turn }: View, u: number, v: number) => u * Math.cos(turn) - v * Math.sin(turn);
const depth = ({ turn, near }: View, u: number, v: number) =>
  near + u * Math.sin(turn) + v * Math.cos(turn);

/** Where a point lands: u metres along the car (away from where it drives), v across the road. */
export function project(view: View, u: number, v: number, up = 0) {
  const z = Math.max(1.2, depth(view, u, v));
  return {
    x: PICTURE.width / 2 + (LENS * across(view, u, v)) / z,
    y: HORIZON + (LENS * (view.height - up)) / z,
    z,
  };
}

const clamp = (x: number, low = 0, high = 1) => Math.max(low, Math.min(high, x));

/** The metres of road until the petrol station. */
export const TRIP = 78;
const TOP_SPEED = 19;
/** From this far out the car arrives by itself. */
const ROLL_IN = 11;
const SUBSTEP = 1 / 60;

export type Drive = { s: number; v: number };

/** The way driven (s, metres) and the speed (v, m/s), `dt` seconds later. */
export function driveOn(drive: Drive, held: boolean, dt: number): Drive {
  let { s, v } = drive;
  const steps = Math.max(1, Math.ceil(dt / SUBSTEP - 1e-6));
  const h = dt / steps;
  for (let i = 0; i < steps && s < TRIP; i++) {
    const rest = TRIP - s;
    const home = rest < ROLL_IN && s > 0;
    // Slower towards the station, so that the car can stop there.
    const top = Math.min(TOP_SPEED, Math.sqrt(Math.max(0.05, 10.4 * rest)) + 0.25);
    const want = held || home ? top : 0;
    const quick = want > v ? 1.5 : want < v && rest < 40 ? 9 : 1.6;
    v = Math.min(top, v + (want - v) * Math.min(1, h * quick));
    // The last crawl would go on for ever.
    if (!want && v < 0.05) v = 0;
    s = Math.min(TRIP, s + v * h);
    if (TRIP - s < 0.03) s = TRIP;
  }
  return { s, v: s >= TRIP ? 0 : v };
}

const smooth = (from: number, to: number, x: number) => {
  const t = clamp((x - from) / (to - from));
  return t * t * (3 - 2 * t);
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/** The light by the share of the way driven. */
export const nightAt = (p: number) => smooth(0.12, 0.72, p);
export const lampsAt = (p: number) => smooth(0.25, 0.6, p);
/** How much of the station's light reaches the car, by the metres driven. */
export const stationLight = (s: number) => smooth(-26, -3, s - TRIP);

export type Colour = [number, number, number];
/** A colour between two, as '#rrggbb'. */
export function blend(a: Colour, b: Colour, t: number) {
  return (
    '#' +
    a
      .map((value, i) =>
        Math.round(mix(value, b[i], t))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}

const SUNSET: Colour = [239, 201, 179],
  NIGHT: Colour = [146, 159, 200],
  STATION_TONE: Colour = [240, 244, 255],
  STREET_LAMP: Colour = [255, 214, 164];

/** What the light leaves of the car's colours, as the colour it is multiplied with. */
export function toneAt(night: number, lit: number, pulse: number) {
  const channel = (i: number) =>
    mix(mix(mix(SUNSET[i], NIGHT[i], night), STATION_TONE[i], lit), STREET_LAMP[i], 0.45 * pulse);
  return blend([channel(0), channel(1), channel(2)], [0, 0, 0], 0);
}

/** A street lamp every 13 metres passes over the car: 0 to 1. */
export function lampPulse(s: number, v: number, night: number, lit: number) {
  const near = clamp(1 - Math.abs(((s / 13) % 1) - 0.5) / 0.2);
  return near * night * clamp(v / 9) * clamp(1 - 2 * lit);
}

/** The car's small bob on the road, in points. */
export const bobAt = (s: number, v: number) =>
  (Math.sin(s * 1.6) * 0.6 + Math.sin(s) * 0.4) * clamp(v / 20);

/** Where each layer of scripts/scenes/station.py stands: they pass at their own speeds. */
export const STATION_LAYERS = {
  pumps: { u: 1.3, v: 3.4 },
  canopy: { u: 3, v: 8 },
  shop: { u: 5, v: 14 },
};
export type StationLayer = keyof typeof STATION_LAYERS;

/**
 * How to draw a layer `offset` metres (0 or less) before its place: scaled about its place on the
 * horizon and then moved by x pixels. Null while it is beside or behind the camera.
 */
export function stationLayer(view: View, layer: StationLayer, offset: number) {
  const { u, v } = STATION_LAYERS[layer];
  const z = depth(view, u + offset, v);
  if (z < 2.5) return null;
  const rest = depth(view, u, v);
  return {
    scale: rest / z,
    x: LENS * (across(view, u + offset, v) / z - across(view, u, v) / rest),
  };
}

const round = (value: number) => Math.round(value * 10) / 10;
type Point = { x: number; y: number };
const coords = ({ x, y }: Point) => round(x) + ' ' + round(y);
const inPicture = (points: Point[]) =>
  points.some((p) => p.x >= 0) &&
  points.some((p) => p.x <= PICTURE.width) &&
  points.some((p) => p.y <= PICTURE.height);

/** A closed shape through the points [u, v, up]; nothing if it isn't seen. */
function shape(view: View, corners: [number, number, number?][]) {
  if (corners.some(([u, v]) => depth(view, u, v) <= 1.25)) return '';
  const points = corners.map(([u, v, up]) => project(view, u, v, up));
  return inPicture(points) ? 'M' + points.map(coords).join('L') + 'Z' : '';
}

// The same streaks every time.
let seed = 7;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const STREAKS = Array.from({ length: 70 }, () => ({
  u: random() * 40,
  v: -1.3 + random() * 8,
}));
/** The traffic behind: metres across, height and colour. */
const TRAFFIC: [number, number, string][] = [
  [5.4, 0.66, '#ff3c28'],
  [5.6, 0.8, '#ff5a3c'],
  [6.4, 0.62, '#ffdcaa'],
];

/**
 * What moves on the road `s` metres into the drive at `v` m/s, as SVG paths in the picture's pixels:
 * one of each kind, so that a frame redraws only a few.
 */
export function roadPaths(view: View, s: number, v: number) {
  // Longer at speed, like a camera sees them.
  const blur = v * 0.05;
  let dashes = '';
  for (let i = -3; i < 9; i++) {
    const u = i * 9 + (s % 9) - 2;
    const [from, to] = [u - blur, u + 3.9 + blur];
    dashes += shape(view, [
      [from, 2.59],
      [to, 2.59],
      [to, 2.71],
      [from, 2.71],
    ]);
  }

  // The posts of the rail behind the car.
  let posts = '';
  for (let u = -6 + (s % 2); u < 42; u += 2) {
    if (depth(view, u, 7.6) <= 1.25) continue;
    const foot = project(view, u, 7.6);
    const top = project(view, u + 0.12 + blur * 0.6, 7.6, 0.5);
    const width = Math.max(4, top.x - foot.x + 4);
    if (!inPicture([foot, { x: foot.x + width, y: top.y }])) continue;
    posts += `M${coords({ x: foot.x, y: top.y })}h${round(width)}V${round(foot.y)}h${-round(width)}Z`;
  }

  let streaks = '';
  if (v > 0.4) {
    for (const streak of STREAKS) {
      const u = ((streak.u + s) % 40) - 8;
      const end = u + 0.6 + v * 0.13;
      if (depth(view, u, streak.v) <= 1.25 || depth(view, end, streak.v) <= 1.25) continue;
      const points = [project(view, u, streak.v), project(view, end, streak.v)];
      if (inPicture(points)) streaks += 'M' + points.map(coords).join('L');
    }
  }

  const lights = TRAFFIC.flatMap(([across, up, color]) =>
    [
      { half: 0.1, opacity: 0.08 },
      { half: 0.014, opacity: 0.8 },
    ].map(({ half, opacity }) => ({
      d: shape(view, [
        [-6, across, up - half],
        [50, across, up - half],
        [50, across, up + half],
        [-6, across, up + half],
      ]),
      color,
      opacity,
    })),
  );
  return { dashes, posts, streaks, lights };
}

/** Where station.py puts the display of the pump beside the car: its lower left corner and its size. */
export function pumpDisplay(view: View) {
  const u = view.turn ? 1.3 : -2.3;
  const from = project(view, u - 0.32, 3.3, 1.5);
  const to = project(view, u + 0.32, 3.3, 1.5);
  return {
    x: from.x,
    y: from.y,
    width: to.x - from.x,
    height: from.y - project(view, u - 0.32, 3.3, 1.68).y,
  };
}

/** The height of the hubs, and how far the rear wheel is behind the near one, in metres. */
const HUB = 0.32;
export const REAR_HUB = 2.6;

/** How far a wheel of 32 cm radius has turned after `s` metres, in radians. */
export const rolled = (s: number) => s / HUB;

/**
 * The way along the car in the photo's view, `u` metres behind the near front wheel, on the screen
 * at the height of a hub: across and down, with a metre of height as the unit.
 */
export function alongAxis(u: number) {
  const view = views.photo;
  const [x, z] = [across(view, u, 0), depth(view, u, 0)];
  return {
    x: (Math.cos(view.turn) * z - x * Math.sin(view.turn)) / z,
    y: (-(view.height - HUB) * Math.sin(view.turn)) / z,
  };
}

/**
 * A wheel is a circle in the car's long side, and its picture an ellipse. This is the transform from
 * the circle to the ellipse, as rotate(turn) scale(scaleX, scaleY) rotate(back), with the heights
 * unchanged. `stretch` corrects the width for one photo.
 */
export function wheelTransform(kind: 'near' | 'rear', stretch: number, mirrored: boolean) {
  const along = alongAxis(kind === 'near' ? 0 : REAR_HUB);
  const flip = mirrored ? -1 : 1;
  const a = along.x * stretch;
  const c = along.y * stretch * flip;
  // The singular value decomposition of [[a, 0], [c, 1]].
  const e = (a + 1) / 2,
    f = (a - 1) / 2,
    g = c / 2,
    h = c / 2;
  const q = Math.hypot(e, h),
    r = Math.hypot(f, g);
  const sum = Math.atan2(h, e),
    difference = Math.atan2(g, f);
  return {
    turn: (sum + difference) / 2,
    scaleX: q + r,
    scaleY: q - r,
    back: (sum - difference) / 2,
  };
}
