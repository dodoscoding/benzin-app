import { describe, expect, it } from 'vitest';
import type { CarHistory } from '../fuel/historySource';
import { NO_CAR, widgetContent } from './widgetContent';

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
      note: '',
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

  it('says that the level is unknown instead of showing numbers, which is not low', () => {
    expect(widgetContent(history(null), now)).toEqual({
      name: 'C 200',
      bodyType: 'sedan',
      low: false,
      range: '',
      percent: '',
      level: 0,
      updated: '',
      stamp: '',
      note: 'Yakıt seviyesi bilinmiyor',
      label: 'C 200, yakıt seviyesi bilinmiyor',
    });
  });

  it('shows the numbers of a tank that is really empty', () => {
    expect(widgetContent(history(0), now)).toMatchObject({
      low: true,
      range: '~0',
      percent: '%0',
      level: 0,
      note: '',
      label: 'C 200, az yakıt, tahmini menzil yaklaşık 0 km, depo yüzde 0 dolu, güncelleme 08:46',
    });
  });

  it('asks for a car when there is none', () => {
    expect(NO_CAR).toEqual({ label: 'Aracını eklemek için aç' });
  });
});
