import { describe, expect, it } from 'vitest';
import { setTripExcluded, number, duration, groupTrips, road, tripTimes, type Drive } from './trips';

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
  it('groups by local departure day across New Year and keeps excluded trips visible', () => {
    const earlier = { ...trip, id: 2, startedAt: today - 60000, excluded: true };
    const yesterday = { ...trip, id: 3, startedAt: new Date(2025, 11, 31, 23, 55).getTime() };
    const groups = groupTrips([earlier, yesterday, trip], today);
    expect(groups.map((g) => g.title)).toEqual(['Bugün', 'Dün']);
    expect(groups[0].data).toEqual([trip, earlier]);
    expect(groups[1].data).toEqual([yesterday]);
  });
  it('uses the speed boundary and elapsed time', () => {
    expect(road(trip)).toBe('Şehir dışı');
    expect(road({ ...trip, averageMovingKmh: 59.9 })).toBe('Şehir içi');
    expect(duration(trip)).toBe('1 sa 30 dk');
    expect(duration({ ...trip, endedAt: today + 10000 })).toBe('1 dk’dan az');
  });
  it('shows an empty list before the first drive', () => {
    expect(groupTrips([])).toEqual([]);
  });
  it('marks arrivals after midnight and keeps the trip under its departure day', () => {
    const night = {
      ...trip,
      startedAt: new Date(2025, 11, 31, 23, 55).getTime(),
      endedAt: new Date(2026, 0, 1, 0, 25).getTime(),
    };
    expect(tripTimes(night)).toBe('23:55–00:25 (+1 gün)');
    expect(duration(night)).toBe('30 dk');
    expect(groupTrips([night], today)[0].title).toBe('Dün');
  });
  it('displays short trips and exact hours without rounding a partial minute up', () => {
    expect(duration({ ...trip, endedAt: today + 59000 })).toBe('1 dk’dan az');
    expect(duration({ ...trip, endedAt: today + 60000 })).toBe('1 dk');
    expect(duration({ ...trip, endedAt: today + 3600000 })).toBe('1 sa');
  });
  it('keeps older days distinct and never rearranges the source array', () => {
    const old = { ...trip, id: 2, startedAt: new Date(2024, 0, 1, 12).getTime() };
    const data = [old, trip];
    expect(groupTrips(data, today).map((g) => g.title)).toEqual(['Bugün', '1 Ocak 2024']);
    expect(data).toEqual([old, trip]);
  });
  it('excludes only the selected trip and lets the user restore it in the same group', () => {
    const original = [trip, { ...trip, id: 2 }];
    const changed = setTripExcluded(original, 2, true);
    expect(changed[0]).toBe(trip);
    expect(changed[1].excluded).toBe(true);
    expect(original[1].excluded).toBe(false);
    expect(groupTrips(changed, today)[0].data).toEqual(changed);
    expect(setTripExcluded(changed, 2, false)).toEqual(original);
  });

  it('formats distance and fuel with Turkish decimals', () => {
    expect(number(18.4, 1)).toBe('18,4');
    expect(number(1.5, 2)).toBe('1,50');
  });
});
