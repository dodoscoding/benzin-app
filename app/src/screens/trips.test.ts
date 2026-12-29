import { describe, expect, it } from 'vitest';
import {
  duration,
  lastDays,
  number,
  road,
  setTripExcluded,
  timeline,
  totals,
  tripDays,
  type Drive,
} from './trips';

const at = (latitude: number, longitude: number) => ({ latitude, longitude });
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
  it('puts a trip under its local departure day across New Year, in the order of driving', () => {
    const earlier = { ...trip, id: 2, startedAt: today - 60000, excluded: true };
    const yesterday = { ...trip, id: 3, startedAt: new Date(2025, 11, 31, 23, 55).getTime() };
    const days = tripDays([trip, yesterday, earlier], today);
    expect(days.slice(0, 2).map((day) => day.title)).toEqual(['Bugün', 'Dün']);
    expect(days[0]).toMatchObject({ trips: [earlier, trip], km: 88, number: '1' });
    expect(days[1].trips).toEqual([yesterday]);
  });
  it('uses the speed boundary and elapsed time', () => {
    expect(road(trip)).toBe('Şehir dışı');
    expect(road({ ...trip, averageMovingKmh: 59.9 })).toBe('Şehir içi');
    expect(duration(trip)).toBe('1 sa 30 dk');
    expect(duration({ ...trip, endedAt: today + 10000 })).toBe('1 dk’dan az');
  });
  it('keeps a trip that arrives after midnight under its departure day', () => {
    const night = {
      ...trip,
      startedAt: new Date(2025, 11, 31, 23, 55).getTime(),
      endedAt: new Date(2026, 0, 1, 0, 25).getTime(),
    };
    expect(duration(night)).toBe('30 dk');
    expect(tripDays([night], today)[1].trips).toEqual([night]);
  });
  it('displays short trips and exact hours without rounding a partial minute up', () => {
    expect(duration({ ...trip, endedAt: today + 59000 })).toBe('1 dk’dan az');
    expect(duration({ ...trip, endedAt: today + 60000 })).toBe('1 dk');
    expect(duration({ ...trip, endedAt: today + 3600000 })).toBe('1 sa');
  });
  it('has every day back to the first trip, also those without one', () => {
    const old = { ...trip, id: 2, startedAt: new Date(2025, 11, 24, 12).getTime() };
    const data = [old, trip];
    const days = tripDays(data, today);
    expect(days.map((day) => day.km)).toEqual([88, 0, 0, 0, 0, 0, 0, 0, 88]);
    expect(days[8].title).toBe('24 Aralık 2025');
    expect(data).toEqual([old, trip]);
    expect(tripDays([trip], today)).toHaveLength(7);
  });
  it('excludes only the selected trip and lets the user restore it in the same group', () => {
    const original = [trip, { ...trip, id: 2 }];
    const changed = setTripExcluded(original, 2, true);
    expect(changed[0]).toBe(trip);
    expect(changed[1].excluded).toBe(true);
    expect(original[1].excluded).toBe(false);
    expect(setTripExcluded(changed, 2, false)).toEqual(original);
  });

  it('formats distance and fuel with Turkish decimals', () => {
    expect(number(18.4, 1)).toBe('18,4');
    expect(number(1.5, 2)).toBe('1,50');
  });

  it('tells a day as stops and drives, joining a stop between two drives', () => {
    const next = { ...trip, id: 2, startedAt: today + 3 * 3600000, endedAt: today + 4 * 3600000 };
    const [home, town] = [at(35.17, 33.36), at(35.33, 33.32)];
    const ends = ({ id }: Drive) =>
      id === 1 ? { start: home, end: town } : { start: at(35.331, 33.32), end: home };
    expect(timeline([trip, next], ends)).toEqual([
      { stop: { place: home, left: trip.startedAt } },
      { drive: trip },
      { stop: { place: town, arrived: trip.endedAt, left: next.startedAt } },
      { drive: next },
      { stop: { place: home, arrived: next.endedAt } },
    ]);
  });
  it('keeps two stops apart when the car was moved or was another one between', () => {
    const next = { ...trip, id: 2, startedAt: today + 3 * 3600000 };
    const apart = ({ id }: Drive) => ({ start: at(35 + id!, 33), end: at(35 + id!, 33) });
    expect(timeline([trip, next], apart)).toHaveLength(6);
    expect(timeline([trip, { ...next, excluded: true }], () => ({}))).toHaveLength(6);
    // Without points nothing says that it was moved.
    expect(timeline([trip, next], () => ({}))).toHaveLength(5);
  });
  it('ends with the drive in progress, which has no arrival', () => {
    expect(timeline([{ ...trip, id: null }], () => ({}))).toHaveLength(2);
  });
  it('counts today as one of the last days', () => {
    const ago = (days: number) => ({
      ...trip,
      startedAt: new Date(2026, 0, 1 - days, 0, 5).getTime(),
    });
    expect(lastDays([ago(0), ago(6), ago(7)], 7, today)).toHaveLength(2);
  });
  it('adds up the own trips and has no average without a distance', () => {
    const sum = totals([
      trip,
      { ...trip, id: 2, distanceKm: 12, fuelLitres: 1 },
      { ...trip, id: 3, excluded: true },
    ]);
    expect(sum).toMatchObject({ count: 2, km: 100, litres: 6, average: 6, elapsed: 180 * 60000 });
    expect(totals([]).average).toBeNull();
  });
});
