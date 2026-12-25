import { describe, expect, it } from 'vitest';
import { latestDrive, panoRange, duration, groupTrips, road, tripTimes, type Drive } from './model';
import { dateFields, decimal, entryTime, fillError, levelError, readingError } from './validation';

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
});

describe('Entry forms', () => {
  it('accepts Turkish decimals and rejects ambiguous or incomplete entries', () => {
    expect(decimal(' 25,75 ')).toBe(25.75);
    expect(decimal('3.5')).toBe(3.5);
    for (const raw of ['', '1,2,3', '-1', '2L', '1e2', '2.']) expect(decimal(raw)).toBeNaN();
  });
  it('checks the tank and the endpoints of the gauge', () => {
    for (const litres of [NaN, 0, -1, 50.01]) expect(fillError(litres, 50)).toBeTruthy();
    expect(fillError(50, 50)).toBe('');
    expect(levelError('0')).toBe('');
    expect(levelError('100')).toBe('');
    expect(levelError('100,1')).toBeTruthy();
    expect(levelError('')).toBeTruthy();
  });
  it('checks both neighbours of a backdated reading, even with unsorted history', () => {
    const readings = [
      { km: 150, time: 30 },
      { km: 100, time: 10 },
    ];
    expect(readingError(140, 20, readings)).toBe('');
    expect(readingError(151, 20, readings)).toContain('sonraki');
    expect(readingError(99, 20, readings)).toContain('önceki');
    expect(readingError(149, 40, readings)).toBeTruthy();
    expect(readingError(150, 40, readings)).toBe('');
    expect(readingError(0, 1, [])).toBe('');
    expect(readingError(1.5, 1, [])).toBeTruthy();
  });
  it('defaults to the instant of saving and supports local dates', () => {
    expect(entryTime(null, today)).toEqual({ time: today, error: '' });
    const leapDay = new Date(2024, 1, 29, 23, 59);
    expect(entryTime(dateFields(leapDay), today)).toEqual({ time: leapDay.getTime(), error: '' });
  });
  it('rejects invalid calendar dates, invalid times and future entries', () => {
    for (const [day, hour] of [
      ['29.02.2025', '09:00'],
      ['01.01.2026', '24:00'],
      ['01.01.2026', '12:01'],
      ['', ''],
      ['31.04.2025', '13:00'],
    ]) {
      expect(entryTime({ day, hour }, today).error).toBeTruthy();
    }
  });
});

describe('Pano', () => {
  it('checks low fuel before rounding the range and avoids a misleading 100 km warning', () => {
    expect(panoRange(99)).toEqual({ low: true, displayKm: 99 });
    expect(panoRange(100)).toEqual({ low: false, displayKm: 100 });
    expect(panoRange(472)).toEqual({ low: false, displayKm: 470 });
    expect(panoRange(0)).toEqual({ low: true, displayKm: 0 });
    expect(panoRange(4)).toEqual({ low: true, displayKm: 4 });
  });
  it('uses the latest included drive even when the history is unsorted', () => {
    const earlier = { ...trip, id: 2, startedAt: today - 3600000 };
    expect(latestDrive([earlier, trip])).toBe(trip);
    expect(latestDrive([earlier, { ...trip, excluded: true }])).toBe(earlier);
    expect(latestDrive([{ ...trip, excluded: true }])).toBeUndefined();
    expect(latestDrive([])).toBeUndefined();
  });
});
