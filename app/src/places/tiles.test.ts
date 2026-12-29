import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../i18n';
import { placeTiles, question, recentStops, shortQuestion } from './tiles';
import type { SavedPlace, TripEnds } from './visits';

const at = (km: number) => ({ latitude: 35 + km / 111.195, longitude: 33 });
const trip = (n: number, to: number): TripEnds => ({
  startedAt: n * 1000,
  endedAt: n * 1000 + 500,
  first: at(50),
  last: at(to),
});
const place = (id: number, km: number, kind: SavedPlace['kind']): SavedPlace => ({
  ...at(km),
  id,
  kind,
  name: kind === 'other' ? 'Spor' : null,
});
afterEach(() => setLanguage('tr'));

describe('placeTiles', () => {
  it('puts home first and counts the visits of each place', () => {
    const saved = [place(1, 5, 'other'), place(2, 9, 'school'), place(3, 0, 'home')];
    const trips = [trip(1, 0), trip(2, 5), trip(3, 0.1), trip(4, 20)];
    const { named, suggested } = placeTiles(trips, { saved, refused: [] }, 5000);
    expect(named.map(({ kind, visits }) => [kind, visits])).toEqual([
      ['home', 2],
      ['school', 0],
      ['other', 1],
    ]);
    expect(suggested).toEqual([]);
  });
});

describe('recentStops', () => {
  it('gives each unnamed place once, the last one first', () => {
    const trips = [trip(1, 7), trip(2, 0), trip(3, 5), trip(4, 5.1)];
    const stops = recentStops(trips, [place(1, 0, 'home')]);
    expect(stops).toEqual([
      { ...at(5.1), at: 4500 },
      { ...at(7), at: 1500 },
    ]);
  });
  it('also gives stops during a trip', () => {
    const halt = { ...at(30), at: 1200 };
    expect(recentStops([trip(1, 7)], [], [halt, { ...at(7), at: 1100 }])).toEqual([
      { ...at(7), at: 1500 },
      halt,
    ]);
  });
  it('stops at six', () => {
    expect(recentStops([1, 2, 3, 4, 5, 6, 7, 8].map((n) => trip(n, n)), [])).toHaveLength(6);
  });
});

it('asks by what the place seems to be', () => {
  expect(shortQuestion('school')).toBe('Okul mu?');
  expect(question('home')).toBe('Burası evin mi?');
  expect(question('other')).toBe('Burası neresi?');
  setLanguage('en');
  expect(question('work')).toBe('Is this your work?');
});
