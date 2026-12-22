import { describe, expect, it } from 'vitest';
import { summariseTrip, type TripPoint } from './trip';

const KM_PER_DEGREE = 111.195;

/** Points heading north at a constant speed, one every 10 seconds. */
function drive(count: number, speed: number, from = { time: 0, km: 0 }): TripPoint[] {
  return Array.from({ length: count }, (_, i) => ({
    id: `${from.time}-${i}`,
    time: from.time + i * 10_000,
    latitude: 35 + (from.km + (i * 10 * speed) / 1000) / KM_PER_DEGREE,
    longitude: 33,
    accuracy: 10,
    speed,
  }));
}

describe('summariseTrip', () => {
  it('measures distance, times and moving speed', () => {
    const trip = summariseTrip(drive(61, 20)); // 600 s at 72 km/h
    expect(trip?.distanceKm).toBeCloseTo(12, 1);
    expect(trip?.averageMovingKmh).toBeCloseTo(72, 0);
    expect(trip?.startedAt).toBe(0);
    expect(trip?.endedAt).toBe(600_000);
  });

  it('drops inaccurate points', () => {
    const points = drive(61, 20);
    points[30] = { ...points[30], latitude: 36, accuracy: 200 };
    expect(summariseTrip(points)?.distanceKm).toBeCloseTo(12, 1);
  });

  it('sorts points that arrive out of order', () => {
    expect(summariseTrip(drive(61, 20).reverse())?.distanceKm).toBeCloseTo(12, 1);
  });

  it('ignores trips under 500 m', () => {
    expect(summariseTrip(drive(5, 10))).toBeNull(); // 400 m
  });

  it('ignores walks', () => {
    expect(summariseTrip(drive(100, 1.4))).toBeNull(); // 1.4 km on foot
  });

  it('leaves out the walk before the drive', () => {
    const walk = drive(30, 1.4);
    const car = drive(61, 20, { time: 300_000, km: 0.42 });
    const trip = summariseTrip([...walk, ...car]);
    expect(trip?.startedAt).toBe(300_000);
    expect(trip?.distanceKm).toBeCloseTo(12, 1);
  });

  it('leaves waiting time out of the moving speed', () => {
    const before = drive(31, 20);
    const after = drive(31, 20, { time: 600_000, km: 6 }); // 5 minutes stopped
    expect(summariseTrip([...before, ...after])?.averageMovingKmh).toBeCloseTo(72, 0);
  });

  it('returns null without points', () => {
    expect(summariseTrip([])).toBeNull();
  });
});
