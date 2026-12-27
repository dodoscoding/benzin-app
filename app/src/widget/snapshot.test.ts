import { afterEach, it, expect, vi } from 'vitest';
import { sampleHistory } from '../fuel/sampleHistory';
import { snapshot } from './snapshot';

let scene: string | null = null;
vi.mock('expo-sqlite/kv-store', () => ({
  default: { getItemSync: (key: string) => (key === 'scene' ? scene : null) },
}));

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

afterEach(() => void vi.useRealTimers());

const NOW = new Date(2026, 11, 24, 12, 0).getTime();

/** What the widgets show at noon of a 50 L car whose gauge showed `level` at 08:40. */
function atNoon(level: number | null, warning?: string) {
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  const time = new Date(2026, 11, 24, 8, 40).getTime();
  return snapshot(
    { ...sampleHistory('new'), levelReadings: level === null ? [] : [{ level, time }] },
    undefined,
    warning,
  );
}

it('gives the time of the last update in the bottom line', () => {
  expect(atNoon(0.5).line).toBe('Güncelleme 08:40');
});

it('names low fuel in the bottom line, beside the time', () => {
  expect(atNoon(0.1)).toMatchObject({ low: 'yes', line: 'Az yakıt · 08:40' });
});

it('names a location problem in the bottom line, also while the fuel is low', () => {
  expect(atNoon(0.5, 'Konum sınırlı').line).toBe('Konum sınırlı');
  expect(atNoon(0.1, 'Konum kapalı')).toMatchObject({ low: 'yes', line: 'Konum kapalı' });
});

it('says in the bottom line that the level is unknown, also with a location problem', () => {
  expect(atNoon(null).line).toBe('Yakıt seviyesi bilinmiyor');
  expect(atNoon(null, 'Konum kapalı').line).toBe('Yakıt seviyesi bilinmiyor');
});

it('treats an empty tank as low, not as unknown', () => {
  expect(atNoon(0)).toMatchObject({
    fraction: '0',
    percent: '%0',
    low: 'yes',
    line: 'Az yakıt · 08:40',
  });
});

it('has the bottom line of every later time, with and without low fuel', () => {
  const lines = (level: number) =>
    JSON.parse(atNoon(level).later).map((texts: { line: string }) => texts.line);
  expect(lines(0.5)).toEqual([
    'Güncelleme dün 08:40',
    'Güncelleme 24 Aralık 08:40',
    'Güncelleme 24 Aralık 2026 08:40',
  ]);
  expect(lines(0.1)).toEqual([
    'Az yakıt · dün 08:40',
    'Az yakıt · 24 Aralık 08:40',
    'Az yakıt · 24 Aralık 2026 08:40',
  ]);
});

it('has no bottom line without a car', () => {
  expect(snapshot(null).line).toBe('');
});

it('names the road chosen on the main screen, with and without a car', () => {
  expect(snapshot(null).scene).toBe('sunset');
  scene = 'snow';
  expect(snapshot(null).scene).toBe('snow');
  expect(snapshot(sampleHistory('new'))).toMatchObject({ scene: 'snow', roads: '[]' });
  scene = null;
});

it('sends the coming roads in advance when they follow the time of day', () => {
  scene = 'auto';
  vi.useFakeTimers({ now: new Date(2026, 5, 24, 12, 0), toFake: ['Date'] });
  const data = snapshot(sampleHistory('new'));
  const roads = JSON.parse(data.roads) as { at: number; scene: string }[];
  expect(data.scene).toBe('sunny');
  expect(roads.slice(0, 4).map((road) => road.scene)).toEqual([
    'sunset',
    'night',
    'sunrise',
    'sunny',
  ]);
  // In seconds, as Swift reads them.
  expect(new Date(roads[0]!.at * 1000).getDate()).toBe(24);
  vi.useRealTimers();
  scene = null;
});
