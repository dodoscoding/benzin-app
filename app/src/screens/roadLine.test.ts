import { describe, expect, it } from 'vitest';
import { labelPlace, smoothed } from './roadLine';

const at = (latitude: number, longitude: number) => ({ latitude, longitude });
/** 0.001 degrees of longitude are one point of the screen. */
const region = { latitude: 35, longitude: 33, latitudeDelta: 0.1, longitudeDelta: 0.2 };
const WIDTH = 200;
const POINT = 0.001;

describe('smoothed', () => {
  it('takes out the jitter of the measurements, and keeps both ends', () => {
    const road = Array.from({ length: 50 }, (_, i) =>
      at(35 + (i % 2) * 0.3 * POINT, 33 + i * POINT),
    );
    const line = smoothed(road, region, WIDTH);
    expect(line.length).toBeLessThan(6);
    expect(line[0].longitude).toBeCloseTo(road[0].longitude, 9);
    expect(line.at(-1)!.longitude).toBeCloseTo(road[49].longitude, 9);
  });
  it('rounds a corner without leaving the road by more than the line is wide', () => {
    const corner = at(35, 33.05);
    const line = smoothed([at(35, 33), corner, at(35.04, 33.05)], region, WIDTH);
    const away = Math.min(
      ...line.map((p) =>
        Math.hypot(p.longitude - corner.longitude, (p.latitude - corner.latitude) / 0.819),
      ),
    );
    expect(line.length).toBeGreaterThan(5);
    expect(away).toBeGreaterThan(POINT);
    expect(away).toBeLessThan(3.5 * POINT);
  });
  it('takes a road that stands still, or has no length', () => {
    expect(smoothed([at(35, 33)], region, WIDTH)).toHaveLength(1);
    for (const { latitude } of smoothed([at(35, 33), at(35, 33), at(35, 33)], region, WIDTH))
      expect(latitude).toBeCloseTo(35, 9);
  });
});

describe('labelPlace', () => {
  const map = { width: 200, height: 100, from: 60 };
  const label = { width: 50, height: 20, rise: 22 };
  const place = (longitude: number, road = [at(35.04, 33), at(35.04, 33.01)]) =>
    labelPlace(at(35, longitude), road, region, map, label);
  it('stays between the texts and the edge of the card', () => {
    expect(place(32.98)).toEqual({ side: 'right', rise: 0 }); // 80 from the left
    expect(place(33.08)).toEqual({ side: 'left', rise: 0 }); // 180 from the left
    expect(labelPlace(at(35, 33), [], region, { ...map, from: 170 }, label)).toBeNull();
  });
  it('covers as little of the road as it can', () => {
    const east = [
      at(35.04, 33.02),
      ...Array.from({ length: 20 }, (_, i) => at(35, 33.02 + i * POINT)),
      at(35.04, 33.04),
    ];
    expect(place(33.02, east)).toEqual({ side: 'left', rise: 0 });
    // To the right it covers the road, and to the left are the texts: it goes below.
    const [first, ...rest] = east;
    const west = [first, ...rest.map((p) => ({ ...p, longitude: p.longitude - 0.04 }))];
    expect(place(32.98, west)).toEqual({ side: 'right', rise: -1 });
  });
  it('leaves the marks at the ends free', () => {
    expect(place(33.02, [at(35, 33.05), at(35.04, 33)])).toEqual({ side: 'left', rise: 0 });
    expect(place(33.02, [at(35, 33.05), at(35, 32.99)])).toEqual({ side: 'right', rise: 1 });
  });
});
