import { describe, expect, it } from 'vitest';
import { hexToHsv, hsvToHex } from '../garage/colour';
import { skyFor, skyUnder } from './carSky';
import { skies } from './daylight';
import { SCENES } from './scenes';

const noon = new Date('2026-12-29T12:00:00+02:00').getTime();

function contrast(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}

describe('the sky of a car', () => {
  it('lets white be read in every paint and scene', () => {
    const paints = Array.from({ length: 36 }, (_, i) => hsvToHex({ h: i * 10, s: 1, v: 1 }));
    const colours = [
      ...[...paints, '#ffffff', '#000000', undefined].flatMap(skyFor),
      ...SCENES.flatMap((scene) => skyUnder(scene, noon)),
    ];
    for (const colour of colours) expect(contrast(colour), colour).toBeGreaterThanOrEqual(4.5);
  });
  it('keeps the hue of a coloured car, and is blue for one without', () => {
    expect(hexToHsv(skyFor('#1a8a3c')[1]).h).toBeCloseTo(hexToHsv('#1a8a3c').h, -1);
    for (const grey of ['#fafbfc', '#6e737a', '#0d0a0a'])
      expect(skyFor(grey)).toEqual(skyFor(undefined));
  });
  it('follows the scene, and the time of day without one', () => {
    expect(skyUnder('sunset', noon)).toBe(skies.sunset);
    expect(skyUnder('plain', noon)).toBe(skies.day);
  });
});
