import { describe, expect, it } from 'vitest';
import { lightAt, skies, starsFor, sunAt } from './daylight';

const lefkosa = { latitude: 35.18, longitude: 33.36 };
const at = (text: string) => new Date(text).getTime();

describe('the light of a trip', () => {
  it('knows how high the sun stands', () => {
    // At noon on the longest day: 90 degrees less the latitude, and the earth's tilt.
    expect(sunAt(at('2026-06-21T09:48:00Z'), lefkosa).height).toBeCloseTo(78.3, 0);
    // Sunset in Lefkoşa on 29 December is at about 16:44 local time.
    const sunset = sunAt(at('2026-12-29T14:44:00Z'), lefkosa);
    expect(Math.abs(sunset.height)).toBeLessThan(1.5);
    expect(sunset.rising).toBe(false);
  });
  it.each([
    ['2026-12-29T02:00:00+02:00', 'night'],
    ['2026-12-29T06:50:00+02:00', 'sunrise'],
    ['2026-12-29T08:30:00+02:00', 'morning'],
    ['2026-12-29T12:00:00+02:00', 'day'],
    ['2026-12-29T15:00:00+02:00', 'afternoon'],
    ['2026-12-29T16:50:00+02:00', 'sunset'],
    // The same hour is night in winter and full of light in summer.
    ['2026-12-29T18:30:00+02:00', 'night'],
    ['2026-06-29T18:30:00+03:00', 'afternoon'],
  ] as const)('%s is %s', (time, light) => {
    expect(lightAt(at(time), lefkosa)).toBe(light);
    expect(lightAt(at(time))).toBe(light);
  });
  it('has skies that white texts can be read on', () => {
    const part = (hex: string, i: number) => {
      const v = parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    };
    for (const colour of Object.values(skies).flat()) {
      const light = 0.2126 * part(colour, 0) + 0.7152 * part(colour, 1) + 0.0722 * part(colour, 2);
      expect(1.05 / (light + 0.05), colour).toBeGreaterThanOrEqual(4.5);
    }
  });
  it('keeps the stars of a trip in place, and inside the sky', () => {
    expect(starsFor(1767000000000)).toEqual(starsFor(1767000000000));
    expect(starsFor(1)).not.toEqual(starsFor(2));
    for (const { x, y } of starsFor(5)) {
      expect(Math.min(x, y)).toBeGreaterThan(0);
      expect(Math.max(x, y)).toBeLessThan(1);
    }
  });
});
