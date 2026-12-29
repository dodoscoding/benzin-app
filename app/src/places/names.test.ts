import { afterEach, expect, it } from 'vitest';
import { setLanguage } from '../i18n';
import { endNames } from './names';
import type { SavedPlace } from './visits';

const HOME = { latitude: 35.2, longitude: 33.3 };
const GYM = { latitude: 35.3, longitude: 33.4 };
/** About 1.1 km from home. */
const ON_THE_WAY = { latitude: 35.21, longitude: 33.3 };
const saved: SavedPlace[] = [
  { id: 1, kind: 'home', name: null, ...HOME },
  { id: 2, kind: 'other', name: 'Spor', ...GYM },
];
const home = { kind: 'home', name: 'Ev' };
const gym = { kind: 'other', name: 'Spor' };
afterEach(() => setLanguage('tr'));

it('names both ends, also where the recording began on the way', () => {
  const trips = [
    { startedAt: 30, endedAt: 40, first: ON_THE_WAY, last: GYM },
    { startedAt: 10, endedAt: 20, first: GYM, last: HOME },
  ];
  expect(endNames(trips, saved).get(10)).toEqual({ from: gym, to: home });
  expect(endNames(trips, saved).get(30)).toEqual({ from: home, to: gym });
  setLanguage('en');
  expect(endNames(trips, saved).get(10)).toEqual({ from: gym, to: { ...home, name: 'Home' } });
});

it('leaves an unknown end without a name', () => {
  const trip = { startedAt: 1, endedAt: 2, first: ON_THE_WAY, last: HOME };
  expect(endNames([trip], saved).get(1)).toEqual({ from: undefined, to: home });
});
