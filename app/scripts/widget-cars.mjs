// Makes the widget's car pictures from the main screen's: small enough for a widget, and coloured
// with the CSS filters of the approved prototype, which the widget can't apply itself.
// Run it again after a car picture changes. jimp-compact comes with expo.
import { fileURLToPath } from 'node:url';
import Jimp from 'jimp-compact';

const WIDTH = 480; // the 158 points of the medium widget, at 3x

const luminance = [0.2126, 0.7152, 0.0722];
const matrix = (rows) => (rgb) =>
  rows.map(([r, g, b]) => r * rgb[0] + g * rgb[1] + b * rgb[2]);
const each = (change) => (rgb) => rgb.map(change);

// The CSS filter functions, as in the Filter Effects specification.
const grayscale = matrix([luminance, luminance, luminance]);
const brightness = (amount) => each((v) => v * amount);
const contrast = (amount) => each((v) => (v - 0.5) * amount + 0.5);
const sepia = matrix([
  [0.393, 0.769, 0.189],
  [0.349, 0.686, 0.168],
  [0.272, 0.534, 0.131],
]);
const hueRotate = (degrees) => {
  const cos = Math.cos((degrees * Math.PI) / 180);
  const sin = Math.sin((degrees * Math.PI) / 180);
  return matrix([
    [0.213 + cos * 0.787 - sin * 0.213, 0.715 - cos * 0.715 - sin * 0.715, 0.072 - cos * 0.072 + sin * 0.928],
    [0.213 - cos * 0.213 + sin * 0.143, 0.715 + cos * 0.285 + sin * 0.14, 0.072 - cos * 0.072 - sin * 0.283],
    [0.213 - cos * 0.213 - sin * 0.787, 0.715 - cos * 0.715 + sin * 0.715, 0.072 + cos * 0.928 + sin * 0.072],
  ]);
};
const saturate = (s) =>
  matrix([
    [0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s],
    [0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s],
    [0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s],
  ]);

const coloured = (hue, amount, light) => [sepia, hueRotate(hue), saturate(amount), brightness(light)];
const looks = {
  'empty-dark': { filters: [grayscale, brightness(0.42), contrast(0.9)] },
  'empty-light': { filters: [grayscale, brightness(1.25), contrast(0.45)], opacity: 0.5 },
  'full-dark': { filters: coloured(176, 3.6, 1.02) },
  'full-light': { filters: coloured(176, 3, 0.95) },
  low: { filters: coloured(-8, 3.4, 1.15) },
};

const path = (name) => fileURLToPath(new URL(`../src/${name}.png`, import.meta.url));

for (const body of ['sedan', 'hatchback', 'suv']) {
  const car = await Jimp.read(path(`screens/cars/${body}`));
  car.resize(WIDTH, Jimp.AUTO, Jimp.RESIZE_BEZIER);
  for (const [look, { filters, opacity = 1 }] of Object.entries(looks)) {
    const picture = car.clone();
    const { data } = picture.bitmap;
    for (let i = 0; i < data.length; i += 4) {
      let rgb = [data[i] / 255, data[i + 1] / 255, data[i + 2] / 255];
      for (const filter of filters) rgb = filter(rgb).map((v) => Math.min(1, Math.max(0, v)));
      rgb.forEach((v, channel) => (data[i + channel] = Math.round(v * 255)));
      data[i + 3] = Math.round(data[i + 3] * opacity);
    }
    await picture.writeAsync(path(`widget/cars/${body}-${look}`));
  }
}
