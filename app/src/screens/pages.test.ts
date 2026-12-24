import { describe, expect, it } from 'vitest';
import {
  openingAfter,
  openingNow,
  openingPage,
  pageAfterCarForm,
  pageAfterTutorial,
  pageAfterWidgetTap,
  startStep,
  tutorialButtons,
  type OpeningMemory,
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
    expect(openingNow(back)).toBe('returning');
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

describe('the opening over a run of the app', () => {
  /** The opening after each app state, the first being the one at launch, at these seconds. */
  const run = (tapped: boolean, ...states: [state: string, seconds: number][]) => {
    let memory: OpeningMemory = { opening: undefined, seen: false, tapped };
    return states.map(([state, seconds]) => {
      const change = { state, now: seconds * 1000, page: 'car' as const, busy: false };
      memory = openingAfter(memory, change);
      return memory.opening;
    });
  };

  it('is not stopped on later returns by one notification tap', () => {
    expect(run(true, ['active', 0], ['background', 10], ['active', 700])).toEqual([
      undefined,
      undefined,
      'returning',
    ]);
  });

  it('keeps running through Control Center, which is no leaving', () => {
    expect(run(false, ['active', 0], ['inactive', 1], ['active', 900])).toEqual([
      'playing',
      'playing',
      'playing',
    ]);
  });

  it('holds the black screen after a start in the background until the app is seen', () => {
    expect(
      run(false, ['background', 0], ['background', 3600], ['active', 3601], ['active', 3602]),
    ).toEqual(['waiting', 'waiting', 'playing', 'playing']);
  });

  it('greets a return after exactly 10 minutes away, not one just under', () => {
    const away = (seconds: number) =>
      run(false, ['active', 0], ['background', 100], ['active', 100 + seconds]).at(-1);
    expect(away(599.999)).toBeUndefined();
    expect(away(600)).toBe('returning');
  });

  it('ends when the app goes to the background', () => {
    expect(run(false, ['active', 0], ['inactive', 1], ['background', 1])).toEqual([
      'playing',
      'playing',
      undefined,
    ]);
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
