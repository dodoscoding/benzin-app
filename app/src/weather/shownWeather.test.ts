import { expect, it } from 'vitest';
import { latestOnly, shownAfter } from './shownWeather';

const weather = { temperature: 12, days: [] };
const shown = { weather, note: '' };
const none = { note: 'Hava alınamadı.' };

it('keeps the weather and its note when a later request gets none', () => {
  expect(shownAfter(shown, none)).toBe(shown);
});

it('shows why there is none while no weather is shown', () => {
  expect(shownAfter({ note: 'Alınıyor…' }, none)).toBe(none);
});

it('takes new weather, and clears it without location access', () => {
  const next = { weather: { temperature: 3, days: [] }, note: 'son yolculuk' };
  expect(shownAfter(shown, next)).toBe(next);
  const noAccess = { note: 'izin', noAccess: true };
  expect(shownAfter(shown, noAccess)).toBe(noAccess);
});

it('knows that an older request is no longer the latest', () => {
  const start = latestOnly();
  const older = start();
  expect(older()).toBe(true);
  const newer = start();
  expect(older()).toBe(false);
  expect(newer()).toBe(true);
});
