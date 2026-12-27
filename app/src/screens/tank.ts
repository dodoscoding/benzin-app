// Spring model from the approved combined prototype, integrated at a fixed 60 Hz.
export const HEIGHT = 96;
/** The corners of the tank. */
export const RADIUS = 34;
// From here up there is no room for idle waves.
export const FULL = 0.995;
const COUNT = 30;
/** How far in from the left the amount stands when it is inside the fuel. */
const INSET = 24;
const yAt = (i: number, across = HEIGHT) => (i * across) / (COUNT - 1);
function center(values: Float32Array) {
  const mean = values.reduce((sum, n) => sum + n, 0) / COUNT;
  for (let i = 0; i < COUNT; i++) values[i] -= mean;
}

/** Where the amount stands from the left, with the surface at `edge`. */
export function amountLeft(edge: number, width: number, amountWidth: number, handle: boolean) {
  // Inside, there is room for the handle, and white stays clear of the palest fuel at the surface.
  if (edge >= INSET + amountWidth + 36) return INSET;
  // Short fuel has its handle beside it, which the amount has to clear.
  const gap = handle && edge < 36 ? 30 : 18;
  return Math.max(0, Math.min(edge + gap, width - amountWidth - 14));
}

export function createLiquid() {
  return {
    fraction: 0,
    displacement: new Float32Array(COUNT),
    velocity: new Float32Array(COUNT),
    drops: [] as { x: number; y: number; r: number }[],
  };
}
type Liquid = ReturnType<typeof createLiquid>;

/** Sets the whole surface swinging. */
export function kick(liquid: Liquid, force: number) {
  for (let i = 0; i < COUNT; i++) liquid.velocity[i] += force * Math.sin(i * 0.42 + 1);
  center(liquid.velocity);
}

/** A bubble where the fuel is touched, if it makes one. It does not push the surface. */
export function bubble(liquid: Liquid, width: number, x: number, y: number, force: number) {
  if (x >= width * liquid.fraction || liquid.drops.length >= 26 || Math.abs(force) <= 0.5)
    return;
  liquid.drops.push({
    x: x + (Math.random() - 0.5) * 26,
    y: y + (Math.random() - 0.5) * 20,
    r: 1.5 + Math.random() * 3.5,
  });
}

// A splash affects the shape only. The level comes exclusively from the estimate.
export function splash(liquid: Liquid, width: number, x: number, y: number, force: number) {
  for (let i = 0; i < COUNT; i++) {
    const offset = (yAt(i) - y) / 24;
    liquid.velocity[i] += force * (Math.exp(-offset * offset) + 0.35 * (1 - (2 * i) / (COUNT - 1)));
  }
  center(liquid.velocity);
  bubble(liquid, width, x, y, force);
}

export function step(liquid: Liquid, target: number, time: number) {
  const { displacement: d, velocity: v } = liquid;
  const delta = target - liquid.fraction;
  liquid.fraction = Math.abs(delta) < 0.0001 ? target : liquid.fraction + delta * 0.055;
  for (let i = 0; i < COUNT; i++) {
    if (Math.abs(delta) > 0.01) v[i] += delta * 2.2 * Math.sin(i * 0.5 + time * 5);
    const a = d[Math.max(0, i - 1)],
      b = d[Math.min(COUNT - 1, i + 1)];
    v[i] = (v[i] - 0.022 * d[i] + 0.21 * (a + b - 2 * d[i])) * 0.965;
  }
  for (let i = 0; i < COUNT; i++) d[i] = Math.max(-46, Math.min(46, d[i] + v[i]));
  center(d);
  liquid.drops = liquid.drops.filter((drop) => {
    drop.y -= 0.5 + drop.r * 0.16;
    return drop.y > -6;
  });
}

/** One step with the level set from outside: the springs only shape the surface. */
export function follow(liquid: Liquid, level: number, time: number) {
  step(liquid, level, time);
  liquid.fraction = level;
}

/** The liquid at this level with nothing moving. */
export function still(liquid: Liquid, level: number) {
  liquid.fraction = level;
  liquid.displacement.fill(0);
  liquid.velocity.fill(0);
}

// True once nothing a touch started is visibly moving any more.
export function settled({ displacement, velocity, drops }: Liquid) {
  const calm = (n: number) => Math.abs(n) < 0.05;
  return drops.length === 0 && displacement.every(calm) && velocity.every(calm);
}

const SWAY_SECONDS = 6;
const FADE_SECONDS = 2;
/**
 * The next size of the idle waves, from 0 to 1, `dt` seconds on, when the bar began to move or was
 * last touched `since` seconds ago. They grow, then fade from whatever size they reached, and end,
 * because drawing them for as long as the screen is open warms the phone.
 */
export const swell = (size: number, since: number, dt: number) =>
  since < SWAY_SECONDS ? Math.min(1, size + dt) : Math.max(0, size - dt / FADE_SECONDS);

/**
 * `width` is the way the liquid fills, `across` how wide it is drawn over that way, and `idle` the
 * size of the waves it makes by itself, from 0 to 1.
 */
export function wave(
  liquid: Liquid,
  width: number,
  time: number,
  back = false,
  idle = 1,
  across = HEIGHT,
) {
  const shift = back ? 1.9 : 0;
  const x = liquid.fraction * width;
  const full = liquid.fraction >= FULL;
  if (x === 0 || (liquid.fraction === 1 && settled(liquid)))
    return 'M0 0 H' + x + ' V' + across + ' H0 Z';
  const edge = (i: number) => {
    const y = yAt(i);
    const ripple =
      full || !idle
        ? 0
        : (Math.sin(time * 1.7 + y * 0.055 + shift) * 2.6 +
            Math.sin(time * 1.1 - y * 0.09 + shift * 2) * 1.5) *
          idle;
    const gap = back && !full ? 6 : 0;
    return Math.max(0, x + liquid.displacement[i] * (back ? 0.6 : 1) + ripple + gap);
  };
  let last = edge(0);
  let path = 'M0 0 H' + last;
  for (let i = 1; i < COUNT; i++) {
    const next = edge(i);
    path +=
      ' Q' + last + ' ' + yAt(i - 1, across) + ' ' + (last + next) / 2 + ' ' + yAt(i - 0.5, across);
    last = next;
  }
  return path + ' L' + last + ' ' + across + ' H0 Z';
}
