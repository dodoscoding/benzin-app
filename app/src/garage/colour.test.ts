import { describe, expect, it } from 'vitest';
import { hexToHsv, hsvToHex, hueAt, shadeAt, stepHue, stepShade } from './colour';

describe('hex and hue, saturation, brightness', () => {
  it('goes there and back', () => {
    expect(hexToHsv('#ff0000')).toEqual({ h: 0, s: 1, v: 1 });
    expect(hexToHsv('#00ff00').h).toBe(120);
    expect(hexToHsv('#0000FF').h).toBe(240);
    for (const hex of ['#17191e', '#f6f5ef', '#a6b0bb', '#b31b28', '#225297', '#7927da'])
      expect(hsvToHex(hexToHsv(hex))).toBe(hex);
  });
});

describe('the square and the slider', () => {
  it('take saturation from left to right and brightness from bottom to top', () => {
    const blue = { h: 240, s: 0.5, v: 0.5 };
    expect(hsvToHex(shadeAt(blue, 1, 0))).toBe('#0000ff');
    expect(hsvToHex(shadeAt(blue, 0, 0))).toBe('#ffffff');
    expect(hsvToHex(shadeAt(blue, 1, 1))).toBe('#000000');
  });

  it('keep a finger outside them at the edge', () => {
    expect(shadeAt({ h: 0, s: 0.5, v: 0.5 }, 2, -1)).toEqual({ h: 0, s: 1, v: 1 });
    expect(hueAt({ h: 0, s: 1, v: 1 }, -0.2).h).toBe(0);
    expect(hueAt({ h: 0, s: 1, v: 1 }, 1.5).h).toBe(359);
  });

  it('keep the hue where there is no colour to see it by', () => {
    const black = shadeAt({ h: 240, s: 1, v: 1 }, 0.5, 1);
    const white = shadeAt({ h: 240, s: 1, v: 1 }, 0, 0);
    expect(black.h).toBe(240);
    expect(white.h).toBe(240);
    expect(hsvToHex(shadeAt(white, 1, 0))).toBe('#0000ff');
  });
});

describe('VoiceOver', () => {
  it('turns the hue in steps, around the circle', () => {
    expect(stepHue({ h: 0, s: 1, v: 1 }, 1).h).toBe(10);
    expect(stepHue({ h: 0, s: 1, v: 1 }, -1).h).toBe(350);
  });

  it('makes it lighter or darker, and more or less vivid, in steps', () => {
    expect(stepShade({ h: 0, s: 0.5, v: 0.5 }, 'v', 1)).toEqual({ h: 0, s: 0.5, v: 0.6 });
    expect(stepShade({ h: 0, s: 0.5, v: 0.5 }, 'v', -1)).toEqual({ h: 0, s: 0.5, v: 0.4 });
    expect(stepShade({ h: 0, s: 0.5, v: 0.5 }, 's', 1)).toEqual({ h: 0, s: 0.6, v: 0.5 });
    expect(stepShade({ h: 0, s: 0.5, v: 0.5 }, 's', -1)).toEqual({ h: 0, s: 0.4, v: 0.5 });
    expect(stepShade({ h: 0, s: 1, v: 1 }, 'v', 1)).toEqual({ h: 0, s: 1, v: 1 });
    expect(stepShade({ h: 0, s: 0, v: 0 }, 's', -1)).toEqual({ h: 0, s: 0, v: 0 });
  });

  it('reaches a strong colour from white, silver and black', () => {
    for (const hex of ['#f6f5ef', '#a6b0bb', '#000000']) {
      let colour = { ...hexToHsv(hex), h: 240 };
      for (let i = 0; i < 10; i++) colour = stepShade(stepShade(colour, 's', 1), 'v', 1);
      expect(hsvToHex(colour)).toBe('#0000ff');
    }
  });
});
