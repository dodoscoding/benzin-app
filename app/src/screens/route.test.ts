import { describe, expect, it } from 'vitest';
import { googleMapsUrl, regionFor, routeLine, thinned } from './route';

const at = (latitude: number, longitude: number) => ({ latitude, longitude });
const none = { top: 0, right: 0, bottom: 0, left: 0 };
const north = (count: number, step: number) =>
  Array.from({ length: count }, (_, i) => at(35 + i * step, 33));

describe('thinned', () => {
  it('thins out a long trip but keeps where it began and ended', () => {
    const points = north(5000, 1e-4);
    const kept = thinned(points);
    expect(kept.length).toBeLessThan(402);
    expect([kept[0], kept[kept.length - 1]]).toEqual([points[0], points[4999]]);
  });
});

describe('regionFor', () => {
  it('has the points in the middle, filling the height or the width', () => {
    const region = regionFor([at(35, 33), at(36, 33)], { width: 100, height: 200, edges: none })!;
    expect(region).toMatchObject({ latitude: 35.5, longitude: 33, latitudeDelta: 1 });
    const wide = regionFor([at(0, 10), at(0, 12)], { width: 100, height: 200, edges: none })!;
    expect(wide.longitudeDelta).toBeCloseTo(2);
    expect(wide.latitudeDelta).toBeCloseTo(4);
  });
  it('keeps the points clear of what covers the map', () => {
    const edges = { top: 60, right: 0, bottom: 40, left: 0 };
    const region = regionFor([at(35, 33), at(36, 33)], { width: 100, height: 200, edges })!;
    // One degree on the free 100 points: 60 of them are above it, 40 below.
    expect(region.latitudeDelta).toBeCloseTo(2);
    expect(region.latitude + region.latitudeDelta / 2).toBeCloseTo(36.6);
  });
  it('does not zoom in on a single point without end, and has nothing for none', () => {
    expect(
      regionFor([at(35, 33)], { width: 100, height: 100, edges: none })!.latitudeDelta,
    ).toBeGreaterThan(0.005);
    expect(regionFor([], { width: 100, height: 100, edges: none })).toBeNull();
  });
});

describe('googleMapsUrl', () => {
  it('drives from start to end, along at most nine points of the trip', () => {
    const url = new URL(googleMapsUrl(north(3000, 1e-4))!);
    expect(url.origin + url.pathname).toBe('https://www.google.com/maps/dir/');
    expect(url.searchParams.get('origin')).toBe('35.00000,33.00000');
    expect(url.searchParams.get('destination')).toBe('35.29990,33.00000');
    expect(url.searchParams.get('waypoints')!.split('|')).toHaveLength(9);
    expect(url.href.length).toBeLessThan(2048);
  });
  it('needs no points between on a short trip, and has no address without a route', () => {
    expect(googleMapsUrl([at(35, 33), at(35.01, 33)])).not.toContain('waypoints');
    expect(googleMapsUrl([at(35, 33)])).toBeNull();
  });
});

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
