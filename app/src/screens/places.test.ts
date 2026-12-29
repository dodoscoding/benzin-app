import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../i18n';
import { placeName } from './places';

const at = (latitude: number, longitude: number) => ({ latitude, longitude });
afterEach(() => setLanguage('tr'));

describe('placeName', () => {
  it('names the town a trip ended in, in the language of the app', () => {
    expect(placeName(at(35.334, 33.32))).toBe('Girne');
    setLanguage('en');
    expect(placeName(at(35.334, 33.32))).toBe('Kyrenia');
  });
  it('says so where the town is only near', () => {
    expect(placeName(at(35.6, 34.43))).toBe('Dipkarpaz yakını');
  });
  it('names nothing without a point or far from every town it knows', () => {
    expect(placeName(undefined)).toBeNull();
    expect(placeName(at(41.01, 28.98))).toBeNull();
  });
});
