import { describe, expect, it } from 'vitest';
import {
  openingPage,
  pageAfterCarForm,
  pageAfterWidgetTap,
  playsOpening,
  startStep,
} from './pages';

describe('where the app opens', () => {
  it('is the main screen once a car is saved', () => {
    expect(openingPage(() => ({ car: {} }))).toEqual({ page: 'car', error: '' });
  });

  it('is the welcome screen without a car', () => {
    expect(openingPage(() => null)).toEqual({ page: 'welcome', error: '' });
  });

  it('is the test page with the error when the read fails', () => {
    const read = () => {
      throw new Error('broken');
    };
    expect(openingPage(read)).toEqual({ page: undefined, error: 'Error: broken' });
  });
});

it('plays the opening at a start with a saved car only', () => {
  expect(playsOpening('car')).toBe(true);
  // Without a car, and on the test page, which a failed read opens.
  expect(playsOpening('welcome')).toBe(false);
  expect(playsOpening(undefined)).toBe(false);
});

describe('where a tap on the widget leads', () => {
  it('leaves the test page and an untouched form for where the app opens', () => {
    expect(pageAfterWidgetTap(undefined, 'car', false)).toBe('car');
    expect(pageAfterWidgetTap('carForm', 'car', false)).toBe('car');
    expect(pageAfterWidgetTap('levelForm', 'car', false)).toBe('car');
    expect(pageAfterWidgetTap(undefined, 'welcome', false)).toBe('welcome');
    expect(pageAfterWidgetTap('welcome', 'welcome', false)).toBe('welcome');
    expect(pageAfterWidgetTap('carForm', 'welcome', false)).toBe('welcome');
    expect(pageAfterWidgetTap('car', undefined, false)).toBeUndefined();
  });

  it('keeps a form that holds something typed', () => {
    expect(pageAfterWidgetTap('carForm', 'car', true)).toBe('carForm');
    expect(pageAfterWidgetTap('levelForm', 'car', true)).toBe('levelForm');
    expect(pageAfterWidgetTap(undefined, 'car', true)).toBe('car');
    expect(pageAfterWidgetTap('carForm', 'welcome', true)).toBe('carForm');
  });
});

describe('where leaving the car form leads', () => {
  it('is the welcome screen without a car', () => {
    expect(pageAfterCarForm('carForm', null)).toBe('welcome');
  });

  it('is the test page with a car, or the main screen for the level form', () => {
    expect(pageAfterCarForm('carForm', {})).toBeUndefined();
    expect(pageAfterCarForm('levelForm', {})).toBe('car');
  });
});

it.each([
  [null, true, 'needsCar'],
  [null, false, 'needsCar'],
  [{}, true, 'explain'],
  [{}, false, 'start'],
] as const)('"Takibi başlat" with car %o, never asked %s: %s', (car, neverAsked, step) => {
  expect(startStep(car, neverAsked)).toBe(step);
});
