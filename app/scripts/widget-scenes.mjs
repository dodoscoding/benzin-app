// Makes the widget's roads from the main screen's: cut to the shape of the small and the medium
// widget, small enough for iOS to accept in a widget, and darker where the texts stand.
// Run `npm run widget-scenes -w app` again after a scene changes.
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Jimp from 'jimp-compact';
import { paintFar, paintNear, WEATHERS } from './widget-weather.mjs';

/** The part of the scene, in its own pixels. In both, the wheels stand where the Swift puts them. */
const SIZES = {
  small: { x: 32, y: 516, w: 907, h: 907, width: 450 },
  medium: { x: 13, y: 742, w: 1180, h: 551, width: 910 },
};

/** Multiplies the colour from one side to the other: [position, red, green, blue]. */
const WARM = {
  small: [
    [0, 0.47, 0.45, 0.49],
    [0.4, 0.85, 0.75, 0.69],
    [0.6, 1, 1, 1],
    [1, 0.47, 0.47, 0.47],
  ],
  medium: [
    [0, 0.55, 0.42, 0.38],
    [0.38, 0.66, 0.52, 0.48],
    [0.66, 1, 1, 1],
    [1, 1, 1, 1],
  ],
};
const COOL = {
  small: [
    [0, 0.75, 0.78, 0.84],
    [0.4, 0.85, 0.87, 0.9],
    [0.6, 1, 1, 1],
    [1, 0.5, 0.52, 0.56],
  ],
  medium: [
    [0, 0.6, 0.63, 0.68],
    [0.38, 0.7, 0.73, 0.78],
    [0.66, 1, 1, 1],
    [1, 1, 1, 1],
  ],
};
/** White on snow needs the darkest ground. */
const SNOW = {
  small: [
    [0, 0.62, 0.66, 0.74],
    [0.4, 0.68, 0.72, 0.8],
    [0.62, 1, 1, 1],
    [0.8, 0.8, 0.83, 0.88],
    [1, 0.28, 0.32, 0.4],
  ],
  medium: [
    [0, 0.36, 0.41, 0.5],
    [0.4, 0.44, 0.49, 0.58],
    [0.7, 1, 1, 1],
    [1, 1, 1, 1],
  ],
};
/** The sky and the fields of the day are not as bright as snow. */
const DAY = {
  small: [
    [0, 0.6, 0.64, 0.7],
    [0.4, 0.66, 0.7, 0.76],
    [0.62, 1, 1, 1],
    [0.8, 0.86, 0.88, 0.9],
    [1, 0.42, 0.44, 0.48],
  ],
  medium: [
    [0, 0.4, 0.45, 0.52],
    [0.4, 0.5, 0.55, 0.62],
    [0.7, 1, 1, 1],
    [1, 1, 1, 1],
  ],
};
const SHADES = {
  sunny: DAY,
  sunrise: WARM,
  sunset: WARM,
  cloudy: DAY,
  fog: DAY,
  rain: COOL,
  overcast: COOL,
  snow: SNOW,
  night: COOL,
};

function shadeAt(stops, at) {
  const next = Math.max(
    1,
    stops.findIndex(([position]) => position >= at),
  );
  const [from, to] = [stops[next - 1], stops[next]];
  const share = (at - from[0]) / (to[0] - from[0]);
  return [1, 2, 3].map((i) => from[i] + (to[i] - from[i]) * share);
}

const path = (name) => fileURLToPath(new URL(`../src/${name}.jpg`, import.meta.url));
mkdirSync(fileURLToPath(new URL('../src/widget/scenes', import.meta.url)), { recursive: true });

for (const [scene, shades] of Object.entries(SHADES)) {
  // An overcast night is the road of the rain, with nothing falling.
  const from = scene === 'overcast' ? 'rain' : scene;
  // The front view also mirrored, for the cars that face the other way in their photo.
  for (const view of ['front', 'mirrored', 'side']) {
    const road = await Jimp.read(path(`screens/scenes/${from}${view === 'side' ? '-side' : ''}`));
    if (view === 'mirrored') road.mirror(true, false);
    for (const [size, { x, y, w, h, width }] of Object.entries(SIZES)) {
      const picture = road.clone().crop(x, y, w, h).resize(width, Jimp.AUTO, Jimp.RESIZE_BEZIER);
      const { data, height } = picture.bitmap;
      for (let row = 0; row < height; row++) {
        for (let column = 0; column < width; column++) {
          const at = size === 'small' ? row / (height - 1) : column / (width - 1);
          const i = 4 * (row * width + column);
          shadeAt(shades[size], at).forEach((v, c) => (data[i + c] = Math.round(data[i + c] * v)));
        }
      }
      paintFar(picture, scene, size);
      await picture.quality(82).writeAsync(path(`widget/scenes/widget-${scene}-${view}-${size}`));
    }
  }
}

// What falls in front of the car, on a clear ground.
for (const weather of WEATHERS) {
  for (const [size, { w, h, width }] of Object.entries(SIZES)) {
    const picture = await new Promise((done, fail) => {
      new Jimp(width, Math.round((width * h) / w), 0, (error, empty) =>
        error ? fail(error) : done(empty),
      );
    });
    paintNear(picture, weather, size);
    await picture.writeAsync(
      path(`widget/scenes/widget-${weather}-near-${size}`).replace(/jpg$/, 'png'),
    );
  }
}
