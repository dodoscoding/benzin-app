/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  afterDueTap,
  afterWidgetTap,
  openingAfter,
  openingNow,
  openingPage,
  pageAfterFirstCar,
  pageAfterTutorial,
  pageAfterWidgetTap,
  tutorialButtons,
  type OpeningMemory,
} from './pages';

const garage = (car: unknown, removed = 0) => ({ readCar: () => car, countRemoved: () => removed });
const broken = {
  readCar: () => {
    throw new Error('broken');
  },
  countRemoved: () => 0,
};

describe('where the app opens', () => {
  it('is the main screen once a car is saved', () => {
    expect(openingPage(garage({ car: {} }))).toBe('car');
  });

  it('is the welcome screen without a car', () => {
    expect(openingPage(garage(null))).toBe('welcome');
  });

  it('is the form that offers the removed cars once every car was removed', () => {
    expect(openingPage(garage(null, 1))).toBe('setup');
  });

  it('is the page to try again when the read fails', () => {
    expect(openingPage(broken)).toBe('failed');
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
    for (const page of ['tutorial', 'settings', 'setup', 'editForm', 'locationIntro'] as const) {
      expect(openingNow({ ...back, page })).toBeUndefined();
    }
  });

  it('is not without a car, or after a failed read', () => {
    expect(openingNow({ ...start, page: openingPage(garage(null)) })).toBeUndefined();
    expect(openingNow({ ...start, page: openingPage(broken) })).toBeUndefined();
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
    for (const page of [
      'debug',
      'setup',
      'addCar',
      'editForm',
      'settingsEdit',
      'settings',
      'fleet',
      'records',
      'locationIntro',
      'car',
    ] as const) {
      expect(pageAfterWidgetTap(page, 'car', false)).toBe('car');
    }
    expect(pageAfterWidgetTap('welcome', 'welcome', false)).toBe('welcome');
    expect(pageAfterWidgetTap('setup', 'welcome', false)).toBe('welcome');
    expect(pageAfterWidgetTap('car', 'failed', false)).toBe('failed');
  });

  it('keeps a form that holds something typed', () => {
    for (const page of ['setup', 'addCar', 'editForm', 'settingsEdit'] as const) {
      expect(pageAfterWidgetTap(page, 'car', true)).toBe(page);
    }
    expect(pageAfterWidgetTap('debug', 'car', true)).toBe('car');
  });

  const MERCEDES = 'com.altanesmer.benzin://car/2';

  it('opens the car of the tapped widget, not the one last open', () => {
    expect(afterWidgetTap('car', 'car', false, MERCEDES)).toEqual({ page: 'car', car: 2 });
  });

  // Nothing here can compile the widgets, so this only sees that they still name their car.
  it('is given the car by the widgets', () => {
    const swift = readFileSync(
      new URL('../../widget-extension/FuelWidgets.swift', import.meta.url),
      'utf8',
    );
    expect(swift).toContain('"://" + (entry.vehicle.map { "car/" + $0 } ?? "")');
    expect(swift.match(/vehicle:id\)/g)).toHaveLength(2); // with and without saved content
  });

  it('opens a different car for each of two widgets', () => {
    const car = (id: number) =>
      afterWidgetTap('settings', 'car', false, `com.altanesmer.benzin://car/${id}`).car;
    expect([car(1), car(2)]).toEqual([1, 2]);
  });

  it('reads the car whatever the bundle id of the build', () => {
    expect(afterWidgetTap('car', 'car', false, 'org.example.fuel-test://car/12').car).toBe(12);
  });

  it('takes no car from a widget without one, or from a malformed URL', () => {
    for (const path of [
      '',
      'car',
      'car/',
      'car/0',
      'car/-1',
      'car/abc',
      'car/2abc',
      'car/2/',
      'car/2?x=1',
      'car/1.5',
      'car/9007199254740993',
      'other/2',
    ]) {
      const url = 'com.altanesmer.benzin://' + path;
      expect(afterWidgetTap('car', 'car', false, url)).toEqual({ page: 'car' });
    }
  });

  it('takes no car over a form with typed values or the tutorial', () => {
    for (const page of ['setup', 'addCar', 'editForm', 'settingsEdit'] as const) {
      expect(afterWidgetTap(page, 'car', true, MERCEDES)).toEqual({ page });
    }
    expect(afterWidgetTap('tutorial', 'car', false, MERCEDES)).toEqual({ page: 'tutorial' });
  });

  it('takes no car when the app opens on another page than the main screen', () => {
    expect(afterWidgetTap('car', 'failed', false, MERCEDES)).toEqual({ page: 'failed' });
  });
});

describe('where a tap on a due date’s notification leads', () => {
  it('opens the dates of its car', () => {
    for (const page of ['car', 'settings', 'fleet', 'editForm'] as const) {
      expect(afterDueTap(page, 'car', false, 2)).toEqual({ page: 'car', papers: 2 });
    }
  });

  it('leaves a form with typed values and the tutorial as they are', () => {
    for (const page of ['setup', 'addCar', 'editForm', 'settingsEdit'] as const) {
      expect(afterDueTap(page, 'car', true, 2)).toEqual({ page });
    }
    expect(afterDueTap('tutorial', 'car', false, 2)).toEqual({ page: 'tutorial' });
  });

  it('opens where the app opens without a car', () => {
    expect(afterDueTap('welcome', 'welcome', false, 2)).toEqual({ page: 'welcome' });
    expect(afterDueTap('settings', 'setup', false, 2)).toEqual({ page: 'setup' });
  });
});

describe('after the first car is saved', () => {
  it('shows the tutorial', () => {
    expect(pageAfterFirstCar(garage({}), false)).toBe('tutorial');
  });

  it('goes on to the location step when a removed car was brought back', () => {
    // Restoring the only removed car leaves none removed.
    expect(pageAfterFirstCar(garage({}, 0), true)).toBe('locationStep');
  });

  it('goes on to the location step for a driver who removed cars', () => {
    expect(pageAfterFirstCar(garage({}, 1), false)).toBe('locationStep');
  });

  it('goes on to the location step when the removed cars can’t be read', () => {
    const unreadable = {
      readCar: () => ({}),
      countRemoved: (): number => {
        throw new Error('broken');
      },
    };
    expect(pageAfterFirstCar(unreadable, false)).toBe('locationStep');
  });
});

describe('leaving the tutorial', () => {
  it('leads on to the location step on the way to the main screen', () => {
    expect(pageAfterTutorial(garage({}), false)).toBe('locationStep');
  });

  it('returns to the main screen when it was reopened', () => {
    expect(pageAfterTutorial(garage({}), true)).toBe('car');
  });

  it('goes where the app opens without a car, or after a failed read', () => {
    expect(pageAfterTutorial(garage(null), false)).toBe('welcome');
    expect(pageAfterTutorial(garage(null, 1), true)).toBe('setup');
    expect(pageAfterTutorial(broken, false)).toBe('failed');
    expect(pageAfterTutorial(broken, true)).toBe('failed');
  });
});

describe('the tutorial', () => {
  it('stays through a tap on the widget', () => {
    expect(pageAfterWidgetTap('tutorial', 'welcome', false)).toBe('tutorial');
    expect(pageAfterWidgetTap('tutorial', 'car', false)).toBe('tutorial');
    expect(pageAfterWidgetTap('tutorial', 'car', true)).toBe('tutorial');
  });

  it('says "Geç" and "Sonraki", and "Devam" on the last of its steps', () => {
    expect(tutorialButtons(0, false)).toEqual({ skip: 'Geç', button: 'Sonraki' });
    expect(tutorialButtons(1, false)).toEqual({ skip: 'Geç', button: 'Sonraki' });
    expect(tutorialButtons(2, false)).toEqual({ skip: 'Geç', button: 'Devam' });
  });

  it('says "Kapat" and "Tamam" when it was reopened', () => {
    expect(tutorialButtons(0, true)).toEqual({ skip: 'Kapat', button: 'Sonraki' });
    expect(tutorialButtons(2, true)).toEqual({ skip: 'Kapat', button: 'Tamam' });
  });
});
