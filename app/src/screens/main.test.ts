import { describe, expect, it } from 'vitest';
import { rangeDisplay, latestTrip } from './main';
import { createLiquid, settled, splash, step, wave } from './tank';
import { setTripExcluded } from './trips';

describe('Combined main screen', () => {
  it('shows the three prototype levels and checks low fuel after rounding', () => {
    expect(rangeDisplay(3400 / 7.2)).toEqual({ km: 470, low: false });
    expect(rangeDisplay(600 / 7.2)).toEqual({ km: 80, low: true });
    expect(rangeDisplay(5000 / 7.2)).toEqual({ km: 690, low: false });
    expect(rangeDisplay(94.9)).toEqual({ km: 90, low: true });
    expect(rangeDisplay(95)).toEqual({ km: 100, low: false });
    expect(rangeDisplay(99.9)).toEqual({ km: 100, low: false });
    expect(rangeDisplay(100)).toEqual({ km: 100, low: false });
  });
  it('shows the latest included trip, including after undo', () => {
    const trip = {
      id: 1,
      startedAt: 10,
      endedAt: 12,
      distanceKm: 20,
      averageMovingKmh: 60,
      excluded: false,
      fuelLitres: 1,
    };
    const newer = { ...trip, id: 2, startedAt: 15, endedAt: 20 };
    const trips = [trip, newer];
    expect(latestTrip(trips)).toBe(newer);
    const excluded = setTripExcluded(trips, 2, true);
    expect(latestTrip(excluded)).toBe(trip);
    expect(latestTrip(setTripExcluded(excluded, 1, true))).toBeUndefined();
    expect(latestTrip(setTripExcluded(excluded, 2, false))).toEqual(newer);
    expect(latestTrip([])).toBeUndefined();
  });
  it('moves the liquid on touch without changing the level', () => {
    const liquid = createLiquid();
    liquid.fraction = 0.68;
    const before = wave(liquid, 346, 0);
    splash(liquid, 346, 70, 12, 5);
    step(liquid, 0.68, 0);
    expect(wave(liquid, 346, 0)).not.toBe(before);
    expect(liquid.displacement.reduce((a, b) => a + b, 0)).toBeCloseTo(0, 4);
    expect(liquid.fraction).toBe(0.68);
    for (let i = 0; i < 600; i++) step(liquid, 0.68, i / 60);
    expect(Math.max(...liquid.displacement.map(Math.abs))).toBeLessThan(0.01);
    expect(liquid.drops).toHaveLength(0);
  });
  it('fills monotonically and settles at the new level without a residual wave at empty or full', () => {
    const liquid = createLiquid();
    for (const target of [0.68, 0.88, 1, 0]) {
      for (let i = 0; i < 360; i++) {
        const previous = liquid.fraction;
        step(liquid, target, i / 60);
        expect(Math.abs(target - liquid.fraction)).toBeLessThanOrEqual(Math.abs(target - previous));
      }
      expect(liquid.fraction).toBe(target);
      if (target === 1 || target === 0)
        expect(wave(liquid, 346, 2)).toBe(wave(liquid, 346, 3, true));
    }
  });
  it('splashes a full tank and lets it settle back to full', () => {
    const liquid = createLiquid();
    liquid.fraction = 1;
    expect(settled(liquid)).toBe(true);
    const resting = wave(liquid, 346, 0);
    expect(wave(liquid, 346, 5, true)).toBe(resting);
    splash(liquid, 346, 300, 60, 5);
    expect(settled(liquid)).toBe(false);
    step(liquid, 1, 0);
    expect(wave(liquid, 346, 0)).not.toBe(resting);
    for (let i = 0; i < 600; i++) step(liquid, 1, i / 60);
    expect(settled(liquid)).toBe(true);
    expect(liquid.fraction).toBe(1);
  });
  it('rests without idle waves for Reduce Motion but still reacts to a touch', () => {
    const liquid = createLiquid();
    liquid.fraction = 0.68;
    const still = (time: number) => wave(liquid, 346, time, false, false);
    expect(still(1)).toBe(still(2));
    expect(wave(liquid, 346, 1)).not.toBe(wave(liquid, 346, 2));
    const resting = still(1);
    splash(liquid, 346, 70, 60, 5);
    step(liquid, 0.68, 0);
    expect(still(1)).not.toBe(resting);
  });
});
