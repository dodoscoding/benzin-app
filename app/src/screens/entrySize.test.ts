import { expect, it } from 'vitest';
import { amountScale, digits, hintScale } from './entrySize';

/** A sheet on a 320 pt wide phone, without its sides. */
const width = 276;
const litres = { raw: '123,45', unit: 'L', plus: true, width } as const;
const km = { raw: '1234567', unit: 'km', plus: false, width } as const;

it('keeps today’s size at the usual text size, and for a smaller one', () => {
  for (const fontScale of [0.82, 1]) {
    expect(amountScale({ ...litres, fontScale })).toBe(1);
    expect(amountScale({ ...km, fontScale })).toBe(1);
  }
});
it('grows with the text size where there is room', () => {
  expect(amountScale({ ...litres, raw: '16', width: 349, fontScale: 2 })).toBe(2);
});
it('grows only as far as the amount, its sign and its unit fit the sheet', () => {
  expect(amountScale({ ...litres, fontScale: 3 })).toBeCloseTo(1.152, 3);
  expect(amountScale({ ...km, fontScale: 3 })).toBeCloseTo(1.011, 3);
});
it('shrinks only what doesn’t fit at today’s size', () => {
  expect(amountScale({ ...km, raw: '1234567890', fontScale: 3 })).toBeCloseTo(0.731, 3);
});
it('grows the question in the empty field as far as it fits', () => {
  expect(hintScale('Kaç litre aldın?', 3, width)).toBeCloseTo(1.307, 3);
  expect(hintScale('Kaç litre aldın?', 1.2, width)).toBe(1.2);
});
it('counts digits wider than the signs between them', () => {
  expect(digits('12,5', 10)).toBeCloseTo(30.5);
});
