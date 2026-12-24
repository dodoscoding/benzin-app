import { describe, expect, it } from 'vitest';
import {
  openingPage,
  pageAfterCarForm,
  pageAfterTutorial,
  pageAfterWidgetTap,
  playsOpening,
  startStep,
  tutorialButtons,
} from './pages';

const broken = () => {
  throw new Error('broken');
};

describe('where the app opens', () => {
  it('is the main screen once a car is saved', () => {
    expect(openingPage(() => ({ car: {} }))).toEqual({ page: 'car', error: '' });
  });

  it('is the welcome screen without a car', () => {
    expect(openingPage(() => null)).toEqual({ page: 'welcome', error: '' });
  });

  it('is the test page with the error when the read fails', () => {
    expect(openingPage(broken)).toEqual({ page: undefined, error: 'Error: broken' });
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

describe('the tutorial', () => {
  it('leads to the car form without a car, and to the main screen with one', () => {
    expect(pageAfterTutorial(() => null)).toEqual({ page: 'carForm', error: '' });
    expect(pageAfterTutorial(() => ({}))).toEqual({ page: 'car', error: '' });
  });

  it('is left for the test page with the error when the read fails', () => {
    expect(pageAfterTutorial(broken)).toEqual({ page: undefined, error: 'Error: broken' });
  });

  it('stays through a tap on the widget', () => {
    expect(pageAfterWidgetTap('tutorial', 'welcome', false)).toBe('tutorial');
    expect(pageAfterWidgetTap('tutorial', 'car', false)).toBe('tutorial');
  });

  it('says "Geç" and "Sonraki", and "Aracını ekle" on the last of its pages', () => {
    expect(tutorialButtons(0, 3, false)).toEqual({ skip: 'Geç', button: 'Sonraki', next: 1 });
    expect(tutorialButtons(1, 3, false)).toEqual({ skip: 'Geç', button: 'Sonraki', next: 2 });
    expect(tutorialButtons(2, 3, false)).toEqual({ skip: 'Geç', button: 'Aracını ekle' });
  });

  it('says "Kapat" and "Tamam" when it was reopened', () => {
    expect(tutorialButtons(0, 3, true)).toEqual({ skip: 'Kapat', button: 'Sonraki', next: 1 });
    expect(tutorialButtons(2, 3, true)).toEqual({ skip: 'Kapat', button: 'Tamam' });
  });

  it('keeps "Sonraki" while it has only one page', () => {
    expect(tutorialButtons(0, 1, false)).toEqual({ skip: 'Geç', button: 'Sonraki' });
  });
});

describe('where leaving the car form leads', () => {
  it('is the welcome screen without a car', () => {
    expect(pageAfterCarForm('carForm', () => null)).toEqual({ page: 'welcome', error: '' });
  });

  it('is the test page with a car', () => {
    expect(pageAfterCarForm('carForm', () => ({}))).toEqual({ page: undefined, error: '' });
  });

  it('is the test page with the error when the read fails', () => {
    expect(pageAfterCarForm('carForm', broken)).toEqual({
      page: undefined,
      error: 'Error: broken',
    });
  });

  it('is the main screen for the level form, which needs no read', () => {
    expect(pageAfterCarForm('levelForm', broken)).toEqual({ page: 'car', error: '' });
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
