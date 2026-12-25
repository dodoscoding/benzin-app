import { it, expect } from 'vitest';
import { sampleHistory } from '../fuel/sampleHistory';
import { snapshot } from './snapshot';
it('distinguishes setup, unknown fuel and zero litres', () => {
  expect(snapshot(null).range).toBe('Aracını ekle');
  const h = sampleHistory('new');
  expect(snapshot(h).range).toBe('Seviye gir');
  expect(snapshot({ ...h, levelReadings: [{ level: 0, time: Date.now() }] }).range).toBe('~0 km');
});
it('uses the custom name and ignores excluded trips', () => {
  const h = sampleHistory('normal');
  const data = snapshot({
    ...h,
    car: { ...h.car, name: 'Deniz' },
    trips: h.trips.map((t) => ({ ...t, notMyCar: true })),
  });
  expect(data.name).toBe('Deniz');
  expect(data.last).toBe('');
  expect(data.remaining).toContain('L kaldı');
});

it('matches the tank at half, unknown and full and flags a short range', () => {
  const h = sampleHistory('new');
  const at = (level: number) => snapshot({ ...h, levelReadings: [{ level, time: Date.now() }] });
  expect(snapshot(h).fraction).toBe('');
  expect(at(0.5)).toMatchObject({ fraction: '0.5', percent: '%50', low: '' });
  expect(at(0.1)).toMatchObject({ percent: '%10', low: 'yes' });
  expect(at(1)).toMatchObject({ fraction: '1', percent: '%100' });
});

it('says "dün" from midnight on, and shows a location warning in place of the time', () => {
  const h = sampleHistory('new');
  const known = { ...h, levelReadings: [{ level: 0.5, time: Date.now() }] };
  const later = JSON.parse(snapshot(known).later);
  const midnight = new Date();
  midnight.setHours(24, 0, 0, 0);
  expect(later[0].at).toBe(midnight.getTime() / 1000);
  expect(later[0].stamp).toMatch(/^dün /);
  expect(snapshot(known, undefined, 'Konum kapalı')).toMatchObject({
    stamp: 'Konum kapalı',
    updated: 'Konum kapalı',
    later: '[]',
  });
});
