import { describe, expect, it } from 'vitest';
import { bandsOf, fastest, speedRuns, speedShares } from './speed';

/** Points 100 m apart, at these speeds in km/h. */
const route = (...kmh: (number | undefined)[]) =>
  kmh.map((v, i) => ({
    latitude: 35 + i * 0.0009,
    longitude: 33,
    speed: v === undefined ? undefined : v < 0 ? -1 : v / 3.6,
  }));
const times = (count: number, kmh: number) => Array<number>(count).fill(kmh);

describe('speeds of a route', () => {
  it('cuts the route where the speed changes, without a gap', () => {
    const points = route(...times(10, 20), ...times(10, 100));
    const runs = speedRuns(points)!;
    expect([runs[0].band, runs[runs.length - 1].band]).toEqual([0, 3]);
    for (let i = 1; i < runs.length; i++) {
      expect(runs[i].points[0]).toBe(runs[i - 1].points.at(-1));
    }
    expect(runs[0].points[0]).toBe(points[0]);
    expect(runs.at(-1)!.points.at(-1)).toBe(points[19]);
  });
  it('is not broken up by a single wrong measurement', () => {
    expect(speedRuns(route(...times(10, 70), 0, ...times(10, 70)))).toHaveLength(1);
  });
  it('keeps a stop in traffic', () => {
    const runs = speedRuns(route(...times(10, 70), ...times(6, 10), ...times(10, 70)))!;
    expect(runs.map(({ band }) => band)).toEqual([2, 0, 2]);
  });
  it('fills unknown speeds from the points around them', () => {
    expect(bandsOf(route(-1, -1, -1, -1, ...times(5, 45)))).toEqual(times(9, 1));
  });
  it('has nothing to show without any speed', () => {
    expect(speedRuns(route(undefined, undefined))).toBeNull();
    expect(speedShares(route(-1, -1, -1))).toBeNull();
    expect(speedRuns(route(50))).toBeNull();
  });
  it('shares out the whole way', () => {
    const shares = speedShares(route(...times(20, 20), ...times(20, 80)))!;
    expect(shares.reduce((a, b) => a + b)).toBeCloseTo(1);
    expect(shares[0]).toBeCloseTo(0.5, 1);
    expect(shares[3]).toBe(0);
  });
  it('shares out several trips by their length', () => {
    const shares = speedShares(route(...times(31, 20)), route(50), route(...times(11, 80)))!;
    expect(shares[0]).toBeCloseTo(0.75);
    expect(shares[2]).toBeCloseTo(0.25);
    expect(speedShares()).toBeNull();
  });
  it('finds where the trip was fastest, and not a single wrong measurement', () => {
    const points = route(...times(5, 40), ...times(5, 97), ...times(5, 50), 240, ...times(5, 50));
    const top = fastest(points)!;
    expect(top.kmh).toBe(97);
    expect(points.slice(5, 10)).toContain(top.point);
    expect(fastest(route(undefined, -1))).toBeNull();
    expect(fastest(route(0, 0))).toBeNull();
  });
});
