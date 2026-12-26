/**
 * Finds the wheels of a garage photo that moving.json doesn't have, so that they turn too: the
 * ellipse with the clearest edge and the most alike spokes above where the car touches the ground.
 */
import { alongAxis, REAR_HUB } from '../screens/roadTrip';
import { isMirrored, type Stance } from '../screens/stance';
import type { MovingParts } from './movingParts';

type Pixels = { data: ArrayLike<number>; width: number; height: number };

/** Points on a circle. */
const POINTS = 60;
const COS = Float64Array.from({ length: POINTS }, (_, i) => Math.cos((i / POINTS) * 2 * Math.PI));
const SIN = Float64Array.from({ length: POINTS }, (_, i) => Math.sin((i / POINTS) * 2 * Math.PI));
/** A wheel has 5 to 10 or 12 spokes, so it looks the same turned by one of these shares. */
const SPOKES = [5, 6, 7, 8, 9, 10, 12];
/** The circles inside the wheel that are compared, as shares of its radius. */
const RINGS = [0.35, 0.5, 0.65, 0.8];
/** How much the spokes count against the edge. */
const SYMMETRY = 40;
/** The best edges that are looked at more closely. */
const CANDIDATES = 10;

type Circle = [x: number, y: number, radius: number, stretch: number];

/** The brightness of the solid pixels, softened, and where they are red like the reference paint. */
function layers({ data, width, height }: Pixels, flip: boolean) {
  const bright = new Float32Array(width * height);
  const red = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + (flip ? width - 1 - x : x)) * 4;
      if (data[i + 3] <= 200) continue;
      const r = data[i],
        g = data[i + 1],
        b = data[i + 2];
      bright[y * width + x] = Math.max(r, g, b);
      if (r - Math.max(g, b) > 45) red[y * width + x] = 1;
    }
  }
  // The mean of 3 by 3 pixels, across and then down, mirrored at the rim.
  const soft = (from: Float32Array, step: number, length: number) => {
    const to = new Float32Array(from.length);
    for (let i = 0; i < from.length; i++) {
      const at = step === 1 ? i % width : Math.floor(i / width);
      const before = at > 0 ? i - step : i + step;
      const after = at < length - 1 ? i + step : i - step;
      to[i] = (from[before] + from[i] + from[after]) / 3;
    }
    return to;
  };
  return { bright: soft(soft(bright, 1, width), width, height), red };
}

/**
 * The near and the rear wheel as [x, y, radius, stretch] in the picture's own pixels, as in
 * moving.json, or undefined when what was found can't be two wheels. The photo must be the red
 * source: the red around a tyre is the car's paint.
 */
export function findWheels(pixels: Pixels, stance: Stance): MovingParts['wheels'] | undefined {
  const { width, height } = pixels;
  // Mirrored photos are turned round first, to look left like the others.
  const flip = isMirrored(stance);
  const { bright, red } = layers(pixels, flip);
  const feet = (
    flip ? [stance.right, stance.near, stance.left] : [stance.left, stance.near, stance.right]
  ).map(({ x, y }) => ({ x: flip ? width - 1 - x * width : x * width, y: y * height }));

  /** The pixels on a circle of the car's long side, `radius` wide around a hub at x, y. */
  const ring = new Int32Array(POINTS);
  const trace = (axis: { x: number; y: number }, [x, y, , k]: Circle, radius: number) => {
    for (let i = 0; i < POINTS; i++) {
      const px = Math.trunc(x + axis.x * k * radius * COS[i] + 0.5);
      const py = Math.trunc(y + axis.y * radius * COS[i] - radius * SIN[i] + 0.5);
      ring[i] =
        Math.max(0, Math.min(height - 1, py)) * width + Math.max(0, Math.min(width - 1, px));
    }
    return ring;
  };
  const count = (mask: Uint8Array) => {
    let sum = 0;
    for (let i = 0; i < POINTS; i++) sum += mask[ring[i]];
    return sum / POINTS;
  };

  const inner = new Float64Array(POINTS);
  const outer = new Float64Array(POINTS);
  /** How clearly a dark tyre surrounds a brighter wheel here, with no paint in it. */
  const edge = (axis: { x: number; y: number }, circle: Circle) => {
    const r = circle[2];
    trace(axis, circle, r - 1.5);
    for (let i = 0; i < POINTS; i++) inner[i] = bright[ring[i]];
    trace(axis, circle, r + 2);
    let step = 0,
      clear = 0,
      tyre = 0;
    for (let i = 0; i < POINTS; i++) {
      const b = bright[ring[i]];
      const d = Math.max(-25, Math.min(45, inner[i] - b));
      step += d;
      if (d > 6) clear++;
      tyre += b;
    }
    trace(axis, circle, r + 4);
    let mean = 0;
    for (let i = 0; i < POINTS; i++) mean += (outer[i] = bright[ring[i]]) / POINTS;
    let spread = 0;
    for (let i = 0; i < POINTS; i++) spread += (outer[i] - mean) ** 2 / POINTS;
    let score =
      step / POINTS + (14 * clear) / POINTS - (0.22 * tyre) / POINTS - 0.12 * Math.sqrt(spread);
    trace(axis, circle, r + 3);
    score -= 30 * count(red);
    trace(axis, circle, r - 2);
    return score - 60 * count(red) + 0.2 * r;
  };

  const inside = new Float64Array(RINGS.length * POINTS);
  /** How alike the wheel looks after turning it by one spoke: 0 to 1. */
  const symmetry = (axis: { x: number; y: number }, circle: Circle) => {
    let norm = 1e-6;
    RINGS.forEach((share, j) => {
      trace(axis, circle, circle[2] * share);
      let mean = 0;
      for (let i = 0; i < POINTS; i++) mean += bright[ring[i]] / POINTS;
      for (let i = 0; i < POINTS; i++) {
        const value = bright[ring[i]] - mean;
        inside[j * POINTS + i] = value;
        norm += value * value;
      }
    });
    let best = 0;
    for (const spokes of SPOKES) {
      const shift = POINTS / spokes;
      const whole = Math.floor(shift);
      const part = shift - whole;
      let sum = 0;
      for (let j = 0; j < inside.length; j += POINTS) {
        for (let i = 0; i < POINTS; i++) {
          const a = inside[j + ((i - whole + POINTS) % POINTS)];
          const b = inside[j + ((i - whole - 1 + POINTS) % POINTS)];
          sum += inside[j + i] * (a * (1 - part) + b * part);
        }
      }
      best = Math.max(best, sum / norm);
    }
    return best;
  };

  const find = (
    foot: { x: number; y: number },
    u: number,
    from: number,
    to: number,
    stretches: number[],
  ) => {
    const axis = alongAxis(u);
    const found: { score: number; circle: Circle }[] = [];
    for (let r = from; r < to; r += 2) {
      for (const k of stretches) {
        for (let dx = -4; dx < 28; dx += 3) {
          for (let y = foot.y - r - 16; y < foot.y - r - 2; y += 3) {
            const circle: Circle = [foot.x + dx, y, r, k];
            found.push({ score: edge(axis, circle), circle });
          }
        }
      }
    }
    found.sort((a, b) => b.score - a.score);
    let best = found[0];
    let score = -Infinity;
    for (const {
      circle: [x, y, r, k],
    } of found.slice(0, CANDIDATES)) {
      for (const dx of [-1.5, 0, 1.5]) {
        for (const dy of [-1.5, 0, 1.5]) {
          const circle: Circle = [x + dx, y + dy, r, k];
          const value = edge(axis, circle) + SYMMETRY * symmetry(axis, circle);
          if (value > score) [score, best] = [value, { score: value, circle }];
        }
      }
    }
    // Last, the hub by the spokes alone.
    const [x, y, r, k] = best.circle;
    let hub: Circle = best.circle;
    let quality = symmetry(axis, hub);
    for (let dx = -4; dx <= 4; dx++) {
      for (let dy = -6; dy <= 6; dy++) {
        const circle: Circle = [x + dx, y + dy, r, k];
        const value = symmetry(axis, circle) - 0.004 * (Math.abs(dx) + Math.abs(dy));
        if (value > quality) [quality, hub] = [value, circle];
      }
    }
    return { hub, radius: r, quality };
  };

  // The rear wheel first: the near one is a little larger than it.
  const rear = find(feet[2], REAR_HUB, 26, 43, [1]);
  const near = find(feet[1], 0, rear.radius * 1.04, rear.radius * 1.26, [1, 1.15, 1.3]);

  const behind = rear.hub[0] - near.hub[0];
  const higher = near.hub[1] - rear.hub[1];
  const within = (value: number, low: number, high: number) => value >= low && value <= high;
  if (
    !(near.quality >= 0.3 && rear.quality >= 0.3) ||
    !within(behind, 165, 240) ||
    !within(higher, 5, 35) ||
    !within(near.radius, 34, 52) ||
    !within(rear.radius, 26, 44)
  )
    return undefined;
  const round = (value: number) => Math.round(value * 10) / 10;
  const inPicture = ([x, y, r, k]: Circle) =>
    [flip ? width - 1 - x : x, y, r, k].map(round) as Circle;
  return [inPicture(near.hub), inPicture(rear.hub)];
}
