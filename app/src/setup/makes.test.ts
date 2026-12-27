import { expect, it } from 'vitest';
import { findModels } from './carFinder';
import { makeOf, MAKES } from './makes';

const names = (query: string) => findModels(query).map((m) => m.name);

it.each(MAKES.map((make) => make.name))('finds the models of %s and no others', (make) => {
  const found = names(make);
  expect(found.length).toBeGreaterThan(0);
  expect(found.filter((name) => !name.startsWith(make))).toEqual([]);
});

it('lists the cars most seen in Cyprus first', () => {
  expect(names('Toyota')[0]).toBe('Toyota Vitz');
  expect(names('Mazda')[0]).toBe('Mazda Demio');
});

it('lists a make once', () => {
  const makes = MAKES.map((make) => make.name);
  expect(new Set(makes).size).toBe(makes.length);
});

it('fills every row of three', () => {
  expect(MAKES.length % 3).toBe(0);
});

it('gives each make a colour', () => {
  for (const make of MAKES) expect(make.colour).toMatch(/^#[0-9a-f]{6}$/);
});

it.each([
  ['Toyota Vitz', 'Toyota'],
  ['Mercedes-Benz A-Class', 'Mercedes'],
  ['toyota co', 'Toyota'],
  ['SUZUKİ swıft', 'Suzuki'],
  ['KIA', 'Kia'],
])('knows the make that "%s" begins with', (text, make) => {
  expect(makeOf(text)?.name).toBe(make);
});

it.each(['Mini Cooper', '', 'Fordson', 'toyo', undefined])('finds no make in "%s"', (text) => {
  expect(makeOf(text)).toBeUndefined();
});

/** A colour's place in CIELAB, where distance is how different two colours look. */
function lab(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  const [x, y, z] = [
    (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.9505,
    0.2126 * r + 0.7152 * g + 0.0722 * b,
    (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.089,
  ].map((v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116));
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

it('gives every make a colour of its own', () => {
  const close = MAKES.flatMap((a, i) =>
    MAKES.slice(i + 1)
      .filter((b) => Math.hypot(...lab(a.colour).map((v, j) => v - lab(b.colour)[j])) < 28)
      .map((b) => `${a.name} and ${b.name}`),
  );
  expect(close).toEqual([]);
});
