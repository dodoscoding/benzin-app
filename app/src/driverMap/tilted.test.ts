import { expect, it } from 'vitest';
import { cameraOver, inView, onScreen, placeFrom, shownBy } from './tilted';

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
  expect(cameraOver(GIRNE, free).pitch).toBe(35);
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
