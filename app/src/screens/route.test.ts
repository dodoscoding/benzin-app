import { describe, expect, it } from 'vitest';
import { routeLine } from './route';

const at = (latitude: number, longitude: number) => ({ latitude, longitude });

describe('routeLine', () => {
  it('fits the box with north up', () => {
    const line = routeLine([at(35, 33), at(35.1, 33)], 100, 100, 10);
    expect(line).toMatchObject({ start: { x: 50, y: 90 }, end: { x: 50, y: 10 } });
  });
  it('keeps the true proportions away from the equator', () => {
    // At 60° north, two degrees of longitude are as long as one of latitude.
    const line = routeLine([at(60, 10), at(60, 12), at(61, 12)], 120, 120, 10)!;
    expect(line.end.x - line.start.x).toBeCloseTo(line.start.y - line.end.y, 0);
  });
  it('thins out a long trip but keeps where it ended', () => {
    const points = Array.from({ length: 5000 }, (_, i) => at(35 + i / 1e4, 33));
    const line = routeLine(points, 100, 100, 10)!;
    expect(line.d.split('L').length).toBeLessThan(170);
    expect(line.end).toEqual({ x: 50, y: 10 });
  });
  it('draws nothing without a distance', () => {
    expect(routeLine([], 100, 100, 10)).toBeNull();
    expect(routeLine([at(35, 33)], 100, 100, 10)).toBeNull();
    expect(routeLine([at(35, 33), at(35, 33)], 100, 100, 10)).toBeNull();
  });
});
