import { describe, expect, it } from 'vitest';
import { keepRegion, shows, type Region } from './keepRegion';
import { regionFor } from './route';

const MAP = { width: 370, height: 176, edges: { top: 50, right: 44, bottom: 32, left: 44 } };
const at = (latitude: number, longitude: number) => ({ latitude, longitude });
/** Trips around İskele: 1.8 km, 5 km, and one around the block. */
const trips = [
  [at(35.288, 33.891), at(35.296, 33.905)],
  [at(35.262, 33.9), at(35.296, 33.93)],
  [at(35.288, 33.891), at(35.2885, 33.8915)],
];

/**
 * A model of Apple's map, which can't run here. RNMapsMapView.mm sets the region while the view is still
 * empty, so it is fitted into almost nothing, and the view then grows with that scale. That last part
 * is read from a screenshot of a phone, not from Apple's code.
 */
function appleMap(size: { width: number; height: number }) {
  let width = 1;
  let scale = 1;
  let centre = at(0, 0);
  const map = {
    keep: (_seen: Region): Region | null => null,
    seen: (): Region => ({
      ...centre,
      latitudeDelta: ((scale * size.height) / size.width) * width,
      longitudeDelta: scale * width,
    }),
    move(to: Region) {
      centre = at(to.latitude, to.longitude);
      scale = to.longitudeDelta / width;
      map.settle();
    },
    settle() {
      const to = map.keep(map.seen());
      if (to) map.move(to);
    },
    layOut() {
      width = size.width;
    },
  };
  return map;
}

/** Where a point is on the map, in points of the screen. */
const spot = (p: { latitude: number; longitude: number }, seen: Region) => ({
  x: ((p.longitude - seen.longitude) / seen.longitudeDelta + 0.5) * MAP.width,
  y: (0.5 - (p.latitude - seen.latitude) / seen.latitudeDelta) * MAP.height,
});

describe('keepRegion', () => {
  it('shows what went wrong without it', () => {
    const region = regionFor(trips[0], MAP)!;
    const map = appleMap(MAP);
    map.move(region);
    map.layOut();
    expect(map.seen().longitudeDelta).toBeGreaterThan(5);
    expect(shows(map.seen(), region)).toBe(false);
  });
  it.each(trips.map((trip) => [trip]))('fills the card with a trip once the map draws', (trip) => {
    const region = regionFor(trip, MAP)!;
    const map = appleMap(MAP);
    map.keep = keepRegion(region);
    map.move(region);
    map.layOut();
    // As TripMap does when the map says that it draws.
    map.move(region);
    const seen = map.seen();
    expect(shows(seen, region)).toBe(true);
    for (const point of trip) {
      const { x, y } = spot(point, seen);
      expect(x).toBeGreaterThan(MAP.edges.left - 5);
      expect(x).toBeLessThan(MAP.width - MAP.edges.right + 5);
      expect(y).toBeGreaterThan(MAP.edges.top - 5);
      expect(y).toBeLessThan(MAP.height - MAP.edges.bottom + 5);
    }
    // Kilometres from top to bottom: the neighbourhood, not the country.
    expect(seen.latitudeDelta * 111).toBeLessThan(10);
  });
  it('keeps the ends of a trip of 1.8 km apart', () => {
    const region = regionFor(trips[0], MAP)!;
    const [a, b] = trips[0].map((point) => spot(point, region));
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(80);
  });
  it('corrects a map that got its size only after it said it was ready', () => {
    const region = regionFor(trips[0], MAP)!;
    const map = appleMap(MAP);
    map.keep = keepRegion(region);
    map.move(region);
    map.layOut();
    map.settle();
    expect(shows(map.seen(), region)).toBe(true);
  });
  it('gives up on a map that never gets there', () => {
    const region = regionFor(trips[0], MAP)!;
    const world = { ...region, latitudeDelta: 40, longitudeDelta: 60 };
    const keep = keepRegion(region);
    const told = Array.from({ length: 50 }, () => keep(world)).filter(Boolean);
    expect(told).toHaveLength(4);
  });
});
