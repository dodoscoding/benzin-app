import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../i18n';
import { placeName, wayName } from './places';

const at = (latitude: number, longitude: number) => ({ latitude, longitude });
afterEach(() => setLanguage('tr'));

describe('placeName', () => {
  it('names the town a trip ended in, in the language of the app', () => {
    expect(placeName(at(35.334, 33.32))).toBe('Girne');
    setLanguage('en');
    expect(placeName(at(35.334, 33.32))).toBe('Kyrenia');
  });
  it('calls the west of Lefkoşa by the name of the city, not of a suburb over the border', () => {
    expect(placeName(at(35.1945, 33.3449))).toBe('Lefkoşa');
    expect(placeName(at(35.1812, 33.335))).toBe('Lefkoşa');
  });
  it('says so where the town is only near', () => {
    expect(placeName(at(35.6, 34.43))).toBe('Dipkarpaz yakını');
  });
  it('names nothing without a point or far from every town it knows', () => {
    expect(placeName(undefined)).toBeNull();
    expect(placeName(at(41.01, 28.98))).toBeNull();
  });
});

describe('wayName', () => {
  const home = { kind: 'home', name: 'Ev' } as const;
  const school = { kind: 'school', name: 'Okul' } as const;
  const [girne, lefkosa] = [at(35.334, 33.32), at(35.178, 33.36)];
  it('names both ends, or the one town that a trip stayed in', () => {
    expect(wayName([lefkosa, at(35.25, 33.3), girne])).toBe('Lefkoşa → Girne');
    expect(wayName([girne, lefkosa, girne])).toBe('Girne');
  });
  it('prefers the names of the driver’s own places', () => {
    expect(wayName([lefkosa, girne], { from: home })).toBe('Ev → Girne');
    expect(wayName([lefkosa, girne], { from: home, to: school })).toBe('Ev → Okul');
  });
  it('has no name without a route or with an unknown end', () => {
    expect(wayName([girne])).toBeNull();
    expect(wayName([girne, at(41.01, 28.98)])).toBeNull();
  });
});
