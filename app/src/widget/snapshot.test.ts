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
