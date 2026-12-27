import { expect, it } from 'vitest';
import { findModels } from './carFinder';
import { MAKES } from './makes';
import { CHIP, chipShare, GLOW, linkColour, mix, NEUTRAL, readable, TEXT_GLOW, toneOf } from './tone';

const neutral = NEUTRAL;
// From screens/colors.ts, which only loads on the phone.
const light = { accent: '#0a63d6', bg: '#e8edf3', panel: '#fafcfe', text: '#121a24', muted: '#4e5c6d' };
const dark = { accent: '#3fa4ff', bg: '#12171f', panel: '#1f2733', text: '#f1f5fa', muted: '#a3b0c1' };
const tone = (car: Partial<Parameters<typeof toneOf>[0]>) =>
  toneOf({ step: 1, found: [], ...car }, neutral);

it('takes the make that all the found models share on the first step', () => {
  const names = (query: string) => findModels(query).map((m) => m.name);
  expect(tone({ found: names('toyota co'), model: 'Mazda Demio' })).toBe('#e5141f');
  expect(tone({ found: names('vw golf') })).toBe('#5a42dc');
  expect(tone({ found: ['Mazda 2', 'Toyota Vitz'] })).toBe(neutral);
  expect(tone({ model: 'Mazda Demio', colour: '#145646' })).toBe(neutral);
});

it('takes the paint, then the make of the model, after that', () => {
  expect(tone({ step: 4, model: 'Mazda Demio', colour: '#145646' })).toBe('#145646');
  expect(tone({ step: 2, found: ['Toyota Vitz'], model: 'Mazda Demio' })).toBe('#b02cc8');
  expect(tone({ step: 5, model: 'Mini Cooper' })).toBe(neutral);
});

/** The contrast of two #rrggbb colours, as WCAG has it. */
function contrast(a: string, b: string) {
  const [high, low] = [a, b]
    .map((hex) => {
      const [r, g, bl] = [1, 3, 5].map((i) => {
        const v = parseInt(hex.slice(i, i + 2), 16) / 255;
        return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
    })
    .sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

it.each(MAKES)('shows the logo of $name on the panel', ({ colour }) => {
  expect(contrast(readable(colour, false), light.panel)).toBeGreaterThanOrEqual(1.7);
  expect(contrast(readable(colour, true), dark.panel)).toBeGreaterThanOrEqual(3);
});

// The swatches of garage/ColourRow.tsx, then black and white: no other paint is darker or lighter.
const PAINTS = [
  '#17191e',
  '#f6f5ef',
  '#a6b0bb',
  '#b31b28',
  '#225297',
  '#145646',
  '#7927da',
  '#000000',
  '#ffffff',
];
/** The accents of the light and the dark theme, before a make is searched for. */
const ACCENTS = ['#0a63d6', '#3fa4ff'];
const TONES = [...MAKES.map((make) => make.colour), ...PAINTS, NEUTRAL, ...ACCENTS];

it.each(TONES)('keeps muted text and links readable over a glow in %s', (colour) => {
  for (const [theme, glow] of [
    [light, GLOW.light],
    [dark, GLOW.dark],
  ] as const) {
    const ground = mix(colour, theme.bg, glow * TEXT_GLOW);
    expect(contrast(theme.muted, ground)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(linkColour(theme), ground)).toBeGreaterThanOrEqual(4.5);
  }
});

it.each(TONES)('keeps the year readable on a chip in %s', (colour) => {
  for (const theme of [light, dark]) {
    const ground = mix(colour, theme.panel, CHIP.newest);
    expect(contrast(theme.text, ground)).toBeGreaterThanOrEqual(4.5);
  }
});

it('tints the newest year most, evenly down to the oldest', () => {
  expect([0, 1, 2].map((i) => chipShare(i, 3))).toEqual([0.3, 0.18, 0.06]);
  expect(chipShare(0, 1)).toBe(0.3);
});
