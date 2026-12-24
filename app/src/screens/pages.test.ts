import { describe, expect, it } from 'vitest';
import { openingPage, pageAfterWidgetTap } from './pages';

describe('where the app opens', () => {
  it('is the main screen once a car is saved', () => {
    expect(openingPage(() => ({ car: {} }))).toEqual({ page: 'car', error: '' });
  });

  it('is the car form without a car', () => {
    expect(openingPage(() => null)).toEqual({ page: 'carForm', error: '' });
  });

  it('is the test page with the error when the read fails', () => {
    const read = () => {
      throw new Error('broken');
    };
    expect(openingPage(read)).toEqual({ page: undefined, error: 'Error: broken' });
  });
});

describe('where a tap on the widget leads', () => {
  it('leaves the test page and an untouched form for where the app opens', () => {
    expect(pageAfterWidgetTap(undefined, 'car', false)).toBe('car');
    expect(pageAfterWidgetTap('carForm', 'car', false)).toBe('car');
    expect(pageAfterWidgetTap('levelForm', 'car', false)).toBe('car');
    expect(pageAfterWidgetTap(undefined, 'carForm', false)).toBe('carForm');
    expect(pageAfterWidgetTap('car', undefined, false)).toBeUndefined();
  });

  it('keeps a form that holds something typed', () => {
    expect(pageAfterWidgetTap('carForm', 'car', true)).toBe('carForm');
    expect(pageAfterWidgetTap('levelForm', 'car', true)).toBe('levelForm');
    expect(pageAfterWidgetTap(undefined, 'car', true)).toBe('car');
  });
});
