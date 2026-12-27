import { describe, expect, it } from 'vitest';
import { rangeDisplay, latestTrip, tankDisplay, fuelDisplay, updateText } from './main';
import { createLiquid, settled, splash, step, swell, wave } from './tank';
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
  it('shows an unknown level as an empty tank bar without a percentage, unlike an empty tank', () => {
    expect(tankDisplay(null, 50)).toEqual({
      target: 0,
      percent: null,
      label: 'Yakıt seviyesi bilinmiyor',
    });
    expect(tankDisplay(0, 50)).toEqual({
      target: 0,
      percent: '%0',
      label: 'Depo yüzde 0 dolu, 0,0 litre',
    });
    expect(tankDisplay(34, 50)).toEqual({
      target: 0.68,
      percent: '%68',
      label: 'Depo yüzde 68 dolu, 34,0 litre',
    });
  });
  it('shows no range or litres for an unknown level, and never calls it low', () => {
    expect(fuelDisplay(null, 50)).toEqual({ low: false, km: null, litres: null });
    expect(fuelDisplay({ litres: 0, rangeKm: 0 }, 50)).toEqual({
      low: true,
      km: 0,
      litres: { left: '0,0 L kaldı', empty: '50,0 L boş' },
    });
    expect(fuelDisplay({ litres: 34, rangeKm: 472 }, 50)).toEqual({
      low: false,
      km: 470,
      litres: { left: '34,0 L kaldı', empty: '16,0 L boş' },
    });
  });
  it('shows only the time for today, and says dün for yesterday', () => {
    const at = (day: number, hour: number, minute: number) =>
      new Date(2026, 11, day, hour, minute).getTime();
    const now = at(24, 12, 0);
    expect(updateText(null, now)).toBeNull();
    expect(updateText(at(24, 8, 46), now)).toBe('Güncelleme 08:46');
    expect(updateText(at(23, 8, 46), now)).toBe('Güncelleme dün 08:46');
  });
  it('dates an older update, with the year only when it is not this year', () => {
    const now = new Date(2026, 11, 24, 12, 0).getTime();
    expect(updateText(new Date(2026, 11, 22, 8, 46).getTime(), now)).toBe(
      'Güncelleme 22 Aralık 08:46',
    );
    expect(updateText(new Date(2025, 11, 22, 8, 46).getTime(), now)).toBe(
      'Güncelleme 22 Aralık 2025 08:46',
    );
  });
  it('goes by calendar days, on both sides of midnight and across a new year', () => {
    const lastMinute = new Date(2026, 11, 31, 23, 59).getTime();
    expect(updateText(lastMinute, lastMinute)).toBe('Güncelleme 23:59');
    expect(updateText(lastMinute, new Date(2027, 0, 1, 0, 0).getTime())).toBe(
      'Güncelleme dün 23:59',
    );
    expect(updateText(lastMinute, new Date(2027, 0, 1, 23, 59).getTime())).toBe(
      'Güncelleme dün 23:59',
    );
    expect(updateText(lastMinute, new Date(2027, 0, 2, 0, 0).getTime())).toBe(
      'Güncelleme 31 Aralık 2026 23:59',
    );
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
  it('moves the liquid on a splash without changing the level', () => {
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
  it('ends the idle waves softly, so that an open screen stops drawing', () => {
    expect(swell(1, 1, 1)).toBe(1);
    expect(swell(1, 5.5, 0.5)).toBe(1);
    expect(swell(1, 7, 1)).toBe(0.5);
    expect(swell(0.5, 8, 1)).toBe(0);
    expect(swell(0, 600, 1)).toBe(0);
  });
  it('grows the idle waves from rest over a second', () => {
    expect(swell(0, 0.25, 0.25)).toBe(0.25);
    expect(swell(0.25, 0.5, 0.25)).toBe(0.5);
    expect(swell(0.5, 1, 0.5)).toBe(1);
  });
  it('grows the idle waves from the size they have when touched as they fade', () => {
    expect(swell(0.5, 0.25, 0.25)).toBe(0.75);
  });
  it('rests without idle waves, as for Reduce Motion, until something splashes it', () => {
    const liquid = createLiquid();
    liquid.fraction = 0.68;
    const still = (time: number) => wave(liquid, 346, time, false, 0);
    expect(still(1)).toBe(still(2));
    expect(wave(liquid, 346, 1)).not.toBe(wave(liquid, 346, 2));
    const resting = still(1);
    splash(liquid, 346, 70, 60, 5);
    step(liquid, 0.68, 0);
    expect(still(1)).not.toBe(resting);
  });
});
