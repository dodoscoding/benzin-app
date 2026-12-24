import { describe, expect, it } from 'vitest';
import {
  openingNow,
  openingPage,
  pageAfterCarForm,
  pageAfterTutorial,
  pageAfterWidgetTap,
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

describe('when the opening plays', () => {
  const start = {
    page: 'car',
    onScreen: true,
    seen: false,
    awayMs: 0,
    tapped: false,
    busy: false,
  } as const;
  const back = { ...start, seen: true, awayMs: 600_000 };

  it('is the first time the app is on screen', () => {
    expect(openingNow(start)).toBe('playing');
  });

  it('waits, when the app started in the background', () => {
    expect(openingNow({ ...start, onScreen: false })).toBe('waiting');
  });

  it('is a return after 10 minutes away, not one just under', () => {
    expect(openingNow(back)).toBe('playing');
    expect(openingNow({ ...back, awayMs: 599_999 })).toBeUndefined();
  });

  it('is not after a tapped notification', () => {
    expect(openingNow({ ...start, tapped: true })).toBeUndefined();
    expect(openingNow({ ...start, onScreen: false, tapped: true })).toBeUndefined();
    expect(openingNow({ ...back, tapped: true })).toBeUndefined();
  });

  it('is not over another page or an open form', () => {
    expect(openingNow({ ...back, busy: true })).toBeUndefined();
    for (const page of ['tutorial', 'settings', 'carForm', 'levelForm', 'locationIntro'] as const) {
      expect(openingNow({ ...back, page })).toBeUndefined();
    }
  });

  it('is not without a car, or on the test page, which a failed read opens', () => {
    expect(openingNow({ ...start, page: openingPage(() => null).page })).toBeUndefined();
    expect(openingNow({ ...start, page: openingPage(broken).page })).toBeUndefined();
  });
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
    expect(pageAfterWidgetTap('settings', 'car', false)).toBe('car');
    expect(pageAfterWidgetTap('locationIntro', 'car', false)).toBe('car');
    expect(pageAfterWidgetTap('car', 'car', false)).toBe('car');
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
    expect(pageAfterWidgetTap('tutorial', 'car', true)).toBe('tutorial');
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
