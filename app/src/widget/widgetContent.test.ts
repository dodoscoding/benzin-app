import { afterEach, describe, expect, it, vi } from 'vitest';
import type { CarHistory } from '../fuel/historySource';
import { widgetContent, widgetTimeline } from './widgetContent';

const UPDATED = new Date(2026, 11, 24, 8, 46).getTime();
const now = new Date(2026, 11, 24, 12, 0).getTime();

/** A 50 L car whose gauge showed `level` this morning. */
const history = (level: number | null): CarHistory => ({
  car: { name: 'C 200', bodyType: 'sedan', tankLitres: 50, averageConsumption: 7 },
  trips: [],
  fillUps: [],
  odometerReadings: [],
  levelReadings: level === null ? [] : [{ time: UPDATED, level }],
});

describe('what the widget shows', () => {
  it('has the range, the percentage and the time of the last update', () => {
    expect(widgetContent(history(0.75), now)).toEqual({
      name: 'C 200',
      bodyType: 'sedan',
      low: false,
      range: '~540',
      percent: '%75',
      level: 0.75,
      updated: 'Güncelleme 08:46',
      stamp: '08:46', // the small widget has no room for the word
      label: 'C 200, tahmini menzil yaklaşık 540 km, depo yüzde 75 dolu, güncelleme 08:46',
    });
  });

  it('says when the fuel is low', () => {
    expect(widgetContent(history(0.125), now)).toMatchObject({
      low: true,
      range: '~90',
      percent: '%13',
      level: 0.125,
      label: 'C 200, az yakıt, tahmini menzil yaklaşık 90 km, depo yüzde 13 dolu, güncelleme 08:46',
    });
  });

  it('shows a full tank', () => {
    expect(widgetContent(history(1), now)).toMatchObject({
      low: false,
      range: '~710',
      percent: '%100',
      level: 1,
    });
  });

  it('has no numbers while the level is unknown, which is not low', () => {
    expect(widgetContent(history(null), now)).toEqual({
      name: 'C 200',
      bodyType: 'sedan',
      low: false,
      range: '',
      percent: '',
      level: 0,
      updated: '',
      stamp: '',
      label: 'C 200',
    });
  });
});

describe('what the widget shows as time passes', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  const at = (...day: [number, number, number, number?, number?]) => new Date(...day).getTime();
  const texts = (from: number, updatedAt = UPDATED) =>
    widgetTimeline(
      { ...history(null), levelReadings: [{ time: updatedAt, level: 0.75 }] },
      from,
    ).map(({ at, content }) => [at, content.stamp]);

  it('says today, then "dün" from midnight, the date from the next and the year from new year', () => {
    expect(texts(now)).toEqual([
      [now, '08:46'],
      [at(2026, 11, 25), 'dün 08:46'],
      [at(2026, 11, 26), '24 Aralık 08:46'],
      [at(2027, 0, 1), '24 Aralık 2026 08:46'],
    ]);
    const [, tomorrow] = widgetTimeline(history(0.75), now);
    expect(tomorrow.content).toMatchObject({
      updated: 'Güncelleme dün 08:46',
      label: expect.stringContaining('güncelleme dün 08:46'),
    });
  });

  it('changes the day exactly at midnight', () => {
    const midnight = at(2026, 11, 25);
    expect(widgetContent(history(0.75), midnight - 1).stamp).toBe('08:46');
    expect(widgetContent(history(0.75), midnight).stamp).toBe('dün 08:46');
    expect(texts(midnight - 1)[1]).toEqual([midnight, 'dün 08:46']);
    expect(texts(midnight)[0]).toEqual([midnight, 'dün 08:46']);
    expect(texts(midnight)[1]).toEqual([at(2026, 11, 26), '24 Aralık 08:46']);
  });

  it('starts from "dün" for an update from yesterday', () => {
    expect(texts(at(2026, 11, 25, 12))).toEqual([
      [at(2026, 11, 25, 12), 'dün 08:46'],
      [at(2026, 11, 26), '24 Aralık 08:46'],
      [at(2027, 0, 1), '24 Aralık 2026 08:46'],
    ]);
  });

  it('only waits for new year for an update from earlier this year', () => {
    expect(texts(now, at(2026, 2, 3, 9, 5))).toEqual([
      [now, '3 Mart 09:05'],
      [at(2027, 0, 1), '3 Mart 2026 09:05'],
    ]);
  });

  it('has nothing left to change for an update from an earlier year', () => {
    expect(texts(now, at(2025, 7, 28, 23, 59))).toEqual([[now, '28 Ağustos 2025 23:59']]);
  });

  it('is "dün" on the first day of a year, and names the old year after it', () => {
    expect(texts(at(2026, 11, 31, 23), at(2026, 11, 31, 22))).toEqual([
      [at(2026, 11, 31, 23), '22:00'],
      [at(2027, 0, 1), 'dün 22:00'],
      [at(2027, 0, 2), '31 Aralık 2026 22:00'],
    ]);
  });

  it('has one content while there is nothing to date', () => {
    expect(widgetTimeline(history(null), now)).toHaveLength(1);
  });

  it('finds midnight after a day of 23 or 25 hours', () => {
    vi.stubEnv('TZ', 'Europe/Berlin');
    for (const [month, day, hours] of [
      [2, 29, 23],
      [9, 25, 25],
    ]) {
      const morning = at(2026, month, day, 1);
      const [, first, second] = texts(morning, morning);
      expect(first).toEqual([at(2026, month, day + 1), 'dün 01:00']);
      expect((first[0] as number) - at(2026, month, day)).toBe(hours * 3_600_000);
      expect(second[0]).toBe(at(2026, month, day + 2));
    }
  });
});
