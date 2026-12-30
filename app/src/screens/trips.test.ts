import { describe, expect, it } from 'vitest';
import {
  byDay,
  consumption,
  dayName,
  duration,
  newestFirst,
  number,
  road,
  sameDay,
  setTripExcluded,
  totals,
  type Drive,
} from './trips';

const today = new Date(2026, 0, 1, 12).getTime();
const trip: Drive = {
  id: 1,
  startedAt: today,
  endedAt: today + 90 * 60000,
  averageMovingKmh: 60,
  distanceKm: 88,
  fuelLitres: 5,
  excluded: false,
};

describe('Trips', () => {
  it('uses the speed boundary and elapsed time', () => {
    expect(road(trip)).toBe('Şehir dışı');
    expect(road({ ...trip, averageMovingKmh: 59.9 })).toBe('Şehir içi');
    expect(duration(trip)).toBe('1 sa 30 dk');
    expect(duration({ ...trip, endedAt: today + 10000 })).toBe('1 dk’dan az');
  });
  it('displays short trips and exact hours without rounding a partial minute up', () => {
    expect(duration({ ...trip, endedAt: today + 59000 })).toBe('1 dk’dan az');
    expect(duration({ ...trip, endedAt: today + 60000 })).toBe('1 dk');
    expect(duration({ ...trip, endedAt: today + 3600000 })).toBe('1 sa');
  });
  it('excludes only the selected trip and lets the user restore it in the same group', () => {
    const original = [trip, { ...trip, id: 2 }];
    const changed = setTripExcluded(original, 2, true);
    expect(changed[0]).toBe(trip);
    expect(changed[1].excluded).toBe(true);
    expect(original[1].excluded).toBe(false);
    expect(setTripExcluded(changed, 2, false)).toEqual(original);
  });

  it('tells the consumption, but not of a trip too short for it', () => {
    expect(consumption(trip)).toBeCloseTo(5.68, 2);
    expect(consumption({ ...trip, distanceKm: 0.4 })).toBeNull();
    expect(consumption({ ...trip, fuelLitres: 0 })).toBeNull();
  });

  it('formats distance and fuel with Turkish decimals', () => {
    expect(number(18.4, 1)).toBe('18,4');
    expect(number(1.5, 2)).toBe('1,50');
  });

  it('puts the last trip first, also when it arrived after midnight', () => {
    const late = new Date(2025, 11, 31, 23, 55).getTime();
    const night = { ...trip, id: 2, startedAt: late, endedAt: today - 11 * 3600000 };
    const data = [night, trip];
    expect(newestFirst(data).map(({ id }) => id)).toEqual([1, 2]);
    expect(data[0]).toBe(night);
  });
  it('names the day of a trip, with the year only where it is another one', () => {
    const on = (...when: [number, number, number]) =>
      dayName({ startedAt: +new Date(...when, 9) }, +new Date(2026, 4, 10, 8));
    expect(on(2026, 4, 10)).toBe('Bugün');
    expect(on(2026, 4, 9)).toBe('Dün');
    expect(on(2026, 3, 27)).toBe('27 Nisan Pazartesi');
    expect(on(2025, 11, 31)).toBe('31 Aralık 2025');
  });
  it('puts the trips under their departure day, the last first', () => {
    const later = { ...trip, id: 2, startedAt: today + 3600000 };
    const before = { ...trip, id: 3, startedAt: new Date(2025, 11, 31, 23, 55).getTime() };
    expect(byDay([before, later, trip]).map(({ data }) => data)).toEqual([[later, trip], [before]]);
    expect(byDay([])).toEqual([]);
  });
  it('finds the trips of one day in the order of driving, and adds up the own ones', () => {
    const morning = { ...trip, id: 2, startedAt: today - 3600000, distanceKm: 12, fuelLitres: 1 };
    const other = { ...trip, id: 3, startedAt: today + 3600000, excluded: true };
    const before = { ...trip, id: 4, startedAt: today - 24 * 3600000 };
    const day = sameDay([other, before, trip, morning], trip);
    expect(day).toEqual([morning, trip, other]);
    expect(totals(day)).toMatchObject({ km: 100, litres: 6 });
  });
});
