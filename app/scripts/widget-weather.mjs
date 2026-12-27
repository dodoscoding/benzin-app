// The rain and snow of the widget's pictures, painted as a camera would see them: the far drops and
// flakes are many, small and faint, the near ones few, large and out of focus.

const HEIGHT = 170; // the points of the widget, in which everything here is measured

function randomFrom(seed) {
  let state = seed;
  return () => (state = (state * 16807) % 2147483647) / 2147483647;
}
const between = (random, [from, to]) => from + (to - from) * random();

/** An empty veil: how much of the falling white covers each pixel, from 0 to 1. */
const veil = (width, height) => ({
  width,
  height,
  unit: height / HEIGHT,
  cover: new Float32Array(width * height),
});

/** Runs over the pixels around a line and adds what `soft` gives for the distance from it. */
function stroke({ width, height, unit, cover }, from, to, radius, amount, fading) {
  const [ax, ay, bx, by] = [...from, ...to].map((v) => v * unit);
  const r = Math.max(radius * unit, 0.45);
  const reach = r * 2.6;
  const length = (bx - ax) ** 2 + (by - ay) ** 2;
  // Thinner than a pixel, a line gets fainter instead.
  const strength = amount * Math.min(1, (radius * unit) / 0.45);
  const [top, bottom] = [Math.floor(Math.min(ay, by) - reach), Math.ceil(Math.max(ay, by) + reach)];
  for (let y = Math.max(0, top); y <= Math.min(height - 1, bottom); y++) {
    const left = Math.floor(Math.min(ax, bx) - reach);
    const right = Math.ceil(Math.max(ax, bx) + reach);
    for (let x = Math.max(0, left); x <= Math.min(width - 1, right); x++) {
      const at = length
        ? Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / length))
        : 0;
      const away = Math.hypot(x - ax - at * (bx - ax), y - ay - at * (by - ay)) / r;
      // A drop fades in and out along its way.
      const along = fading ? Math.sin(Math.PI * Math.min(1, 0.08 + at * 0.92)) ** 0.8 : 1;
      const i = y * width + x;
      const c = strength * along * Math.exp(-away * away * 1.1);
      cover[i] += (1 - cover[i]) * c;
    }
  }
}

/** `layers` as [how many on 100 × 100 points, length or radius, thickness, strength]. */
const RAIN = {
  back: [
    [44, [5, 9], 0.17, [0.16, 0.34]],
    [20, [10, 18], 0.26, [0.2, 0.42]],
  ],
  front: [
    [5, [16, 26], 0.36, [0.24, 0.46]],
    [0.9, [34, 50], 0.8, [0.1, 0.18]],
  ],
};
/** Where the drops hit the wet road, from this height down. */
const SPLASHES = { density: 60, top: 118, widths: [0.7, 2], strengths: [0.14, 0.4] };
const SNOW = {
  back: [
    [110, [0.22, 0.45], [0.35, 0.75]],
    [34, [0.5, 0.95], [0.5, 0.9]],
    [3, [1.6, 2.6], [0.22, 0.38]],
  ],
  front: [
    [7, [0.6, 1.2], [0.7, 0.95]],
    [1.5, [1.7, 2.6], [0.4, 0.6]],
    [0.8, [3.4, 5.4], [0.16, 0.28]],
  ],
};
const SLANT = 0.13;

function rain(target, depth, seed) {
  const random = randomFrom(seed);
  const across = target.width / target.unit;
  for (const [density, lengths, thickness, strengths] of RAIN[depth]) {
    for (let n = (density * across * HEIGHT) / 10000; n > 0; n--) {
      const [x, y] = [random() * (across + 20) - 5, random() * (HEIGHT + 40) - 30];
      const length = between(random, lengths);
      const slant = length * (SLANT + (random() - 0.5) * 0.03);
      stroke(target, [x, y], [x - slant, y + length], thickness, between(random, strengths), true);
    }
  }
  if (depth === 'front') return;
  const { density, top, widths, strengths } = SPLASHES;
  for (let n = (density * across * (HEIGHT - top)) / 10000; n > 0; n--) {
    const [x, y] = [random() * across, top + random() * (HEIGHT - top)];
    const half = between(random, widths) * (0.6 + (y - top) / (HEIGHT - top));
    stroke(target, [x - half, y], [x + half, y], 0.2, between(random, strengths), true);
  }
}

function snow(target, depth, seed) {
  const random = randomFrom(seed);
  const across = target.width / target.unit;
  for (const [density, radii, strengths] of SNOW[depth]) {
    for (let n = (density * across * HEIGHT) / 10000; n > 0; n--) {
      const [x, y] = [random() * across, random() * HEIGHT];
      const radius = between(random, radii);
      // It moves a little while the picture is taken.
      const fall = radius * (0.5 + random() * 0.9);
      const drift = (random() - 0.35) * fall;
      stroke(target, [x, y], [x + drift, y + fall], radius, between(random, strengths));
    }
  }
}

const FALLING = { rain, snow };
/** The colour of what falls, and the seeds of the picture that looked best. */
const LOOKS = {
  rain: { colour: [214, 228, 240], seed: 11, onTexts: 0.8 },
  snow: { colour: [255, 255, 255], seed: 5, onTexts: 0.12 },
};

const ease = (from, to, value) => {
  const share = Math.max(0, Math.min(1, (value - from) / (to - from)));
  return share * share * (3 - 2 * share);
};
/** From 0 on the widget's texts to 1 beside them. A white flake would look like a dot of a letter. */
function besideTexts(size, x, y) {
  if (size === 'small') return ease(62, 78, y) * (1 - ease(140, 150, y));
  return ease(140, 178, x);
}

/** Lets it rain or snow on a road, behind the car. Any other scene stays as it is. */
export function paintFar(picture, scene, size) {
  if (!FALLING[scene]) return;
  const { data, width, height } = picture.bitmap;
  const { colour, seed, onTexts } = LOOKS[scene];
  const far = veil(width, height);
  FALLING[scene](far, 'back', seed);
  far.cover.forEach((cover, i) => {
    const beside = besideTexts(size, (i % width) / far.unit, Math.floor(i / width) / far.unit);
    const c = cover * (onTexts + (1 - onTexts) * beside);
    colour.forEach((v, k) => (data[4 * i + k] = Math.round(data[4 * i + k] * (1 - c) + v * c)));
  });
}

/** Fills an empty picture with the few that fall in front of the car, and nothing on the texts. */
export function paintNear(picture, scene, size) {
  const { data, width, height } = picture.bitmap;
  const { colour, seed } = LOOKS[scene];
  const near = veil(width, height);
  FALLING[scene](near, 'front', seed + 90);
  near.cover.forEach((cover, i) => {
    const beside = besideTexts(size, (i % width) / near.unit, Math.floor(i / width) / near.unit);
    data.set([...colour, Math.round(255 * cover * beside)], 4 * i);
  });
}

export const WEATHERS = Object.keys(FALLING);
