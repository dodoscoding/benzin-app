import { describe, expect, it } from 'vitest';
import { cameraOver, inView, onScreen, placeFrom, shownBy, towards } from './tilted';

const GIRNE = { latitude: 35.334, longitude: 33.32 };
const free = { width: 400, height: 800, top: 180, bottom: 240 };
const north = (degrees: number) => ({ ...GIRNE, latitude: GIRNE.latitude + degrees });

it('puts a place in the middle of what the buttons and the panel leave free', () => {
  for (const shown of [0.016, 1]) {
    const camera = cameraOver(GIRNE, free, shown);
    const point = onScreen(camera, free)(GIRNE);
    expect(point?.x).toBeCloseTo(200);
    expect(point?.y).toBeCloseTo(370);
    expect(shownBy(camera)).toBeCloseTo(shown);
  }
});

it('leans back over a town, and lies flat over the island', () => {
  expect(cameraOver(GIRNE, free).pitch).toBe(55);
  expect(cameraOver(GIRNE, free, 0.03).pitch).toBe(35);
  expect(cameraOver(GIRNE, free, 1).pitch).toBe(0);
});

it('draws what is further away higher and closer together', () => {
  const place = onScreen(cameraOver(GIRNE, free), free);
  const y = [0, 0.002, 0.004].map((far) => place(north(far))?.y ?? NaN);
  expect(y[0] - y[1]).toBeGreaterThan(y[1] - y[2]);
  expect(y[1]).toBeGreaterThan(y[2]);
});

it('turns with the map, and has no point for what is behind the camera', () => {
  const camera = { ...cameraOver(GIRNE, free), heading: 90 };
  const middle = { ...camera.center, longitude: camera.center.longitude + 0.001 };
  expect(onScreen(camera, free)(middle)?.y).toBeLessThan(400);
  expect(onScreen(cameraOver(GIRNE, free), free)(north(-1))).toBeNull();
});

it('knows what is hidden under the buttons or the panel', () => {
  const place = onScreen(cameraOver(GIRNE, free), free);
  expect(inView(GIRNE, place, free)).toBe(true);
  expect(inView(north(0.02), place, free)).toBe(false);
  expect(inView(north(-0.006), place, free)).toBe(false);
  expect(inView({ ...GIRNE, longitude: GIRNE.longitude + 0.01 }, place, free)).toBe(false);
});

it('learns from four points of the map where everything is', () => {
  const truth = onScreen({ ...cameraOver(GIRNE, free), heading: 40 }, free);
  const known = [
    GIRNE,
    north(0.004),
    { ...north(0.002), longitude: GIRNE.longitude + 0.003 },
    { ...north(-0.001), longitude: GIRNE.longitude - 0.004 },
  ].map((at) => ({ at, point: truth(at)! }));
  const place = placeFrom(known)!;
  for (const at of [north(-0.002), { ...north(0.006), longitude: 33.327 }]) {
    expect(place(at)?.x).toBeCloseTo(truth(at)!.x, 1);
    expect(place(at)?.y).toBeCloseTo(truth(at)!.y, 1);
  }
  expect(place(north(-1))).toBeNull();
  expect(placeFrom([known[0], known[0], known[1], known[2]])).toBeNull();
});

describe('the way to a place', () => {
  const east = { latitude: GIRNE.latitude, longitude: GIRNE.longitude + 0.007 };

  it('stands above the driver, wherever it lies', () => {
    for (const there of [east, north(0.006), north(-0.01), north(-0.03), north(0.2)]) {
      const place = onScreen(towards(GIRNE, there, free), free);
      for (const [at, y] of [
        [GIRNE, 180 + 380 * 0.83],
        [there, 180 + 380 * 0.3],
      ] as const) {
        expect(place(at)?.x).toBeCloseTo(200, 0);
        expect(Math.abs((place(at)?.y ?? NaN) - y)).toBeLessThan(3);
      }
    }
  });

  it('is seen from no closer than the streets around it need', () => {
    const near = towards(GIRNE, north(0.0004), free);
    expect(near.altitude).toBe(towards(GIRNE, GIRNE, free).altitude);
    expect(onScreen(near, free)(GIRNE)?.y).toBeCloseTo(180 + 380 * 0.83, 0);
  });

  it('leans less from further away', () => {
    const [near, far] = [north(0.006), north(0.03)].map((at) => towards(GIRNE, at, free));
    expect(near.pitch).toBeGreaterThan(far.pitch);
    expect(near.altitude).toBeLessThan(far.altitude);
  });
});
