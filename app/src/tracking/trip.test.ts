import { describe, expect, it } from 'vitest';
import { judgeTrip, summariseTrip, type TripPoint } from './trip';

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

it('keeps a drive with a stop in it as one trip, with the way before and after', () => {
  const out = drive(31, 20); // 6 km
  const stop = drive(24, 0, { time: 310_000, km: 6 }); // 4 minutes
  const back = drive(31, 20, { time: 550_000, km: 6 });
  const trip = summariseTrip([...out, ...stop, ...back])!;
  expect(trip.distanceKm).toBeCloseTo(12, 1);
  expect(trip.startedAt).toBe(0);
  expect(trip.endedAt).toBe(850_000);
});

describe('a start that was missed', () => {
  const north = (km: number) => ({ latitude: 35 + km / KM_PER_DEGREE, longitude: 33 });
  const points = drive(61, 20);
  const trip = summariseTrip(points)!;

  it('counts from where the car was parked, and says how much that is', () => {
    const whole = summariseTrip(points, north(-1.5))!;
    expect(whole.missedKm).toBeCloseTo(1.5, 2);
    expect(whole.distanceKm).toBeCloseTo(trip.distanceKm + 1.5, 2);
    expect(whole.averageMovingKmh).toBe(trip.averageMovingKmh);
  });

  it('is not guessed when the car stood too far away', () => {
    expect(summariseTrip(points, north(-2.1))).toEqual(trip);
  });

  // As on real drives: the speed came 2 and 12 seconds after the first position.
  it.each([
    ['unknown', -1, 2_000],
    ['too low', 2.1, 12_000],
  ])('counts also when the first speed is %s', (_, speed, before) => {
    const first = { ...points[0], id: 'first', time: -before, speed };
    expect(summariseTrip([first, ...points], north(-1.5))?.missedKm).toBeCloseTo(1.5, 2);
  });

  it('is not added after a walk to the car, as the start was recorded', () => {
    const all = [...drive(10, 1, { time: -200_000, km: -0.1 }), ...points];
    expect(summariseTrip(all, north(-1))).toEqual(trip);
  });

  // As on 30 December: iOS woke the app at a stop on the way, where the car stood for 3 minutes.
  it('counts also when the app was woken while the car stood on the way', () => {
    const stop = { ...points[0], id: 'stop', time: -172_000, speed: 0 };
    const whole = summariseTrip([stop, ...points], north(-0.3))!;
    expect(whole.missedKm).toBeCloseTo(0.3, 2);
    expect(whole.distanceKm).toBeCloseTo(trip.distanceKm + 0.3, 2);
  });

  it('keeps a short drive of which only the end was recorded', () => {
    const end = drive(4, 12); // 360 m
    expect(judgeTrip(end)).toBe('short');
    expect(judgeTrip(end, north(-1.2))).toMatchObject({ startedAt: 0 });
    expect(judgeTrip(end, north(-0.1))).toBe('short');
  });
});
