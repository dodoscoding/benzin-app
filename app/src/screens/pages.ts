import { t } from '../i18n'; /** Which page App shows. */
export type Page =
  | 'welcome'
  | 'tutorial'
  | 'car'
  | 'setup'
  | 'locationIntro'
  | 'fleet'
  | 'addCar'
  | 'fleetEdit'
  | 'editForm'
  | 'settings'
  | 'settingsEdit'
  | 'records'
  | 'debug'
  | 'failed';

/** What decides the page: the active car, and how many cars were removed but can come back. */
type Garage = { readCar: () => unknown; countRemoved: () => number };

/**
 * Where the app opens: the main screen, or the welcome screen while there is no car. A driver who
 * removed every car knows the app already, and gets the form that offers those cars again.
 */
export function openingPage({ readCar, countRemoved }: Garage): Page {
  try {
    if (readCar()) return 'car';
    return countRemoved() > 0 ? 'setup' : 'welcome';
  } catch {
    return 'failed';
  }
}

/**
 * After the first car is saved. A driver who brings a car back, or has removed cars, knows the app.
 * 'locationStep' is the location page when access isn't "Always", and else the main screen.
 */
export function pageAfterFirstCar(
  { countRemoved }: Garage,
  restored: boolean,
): 'tutorial' | 'locationStep' {
  try {
    return !restored && countRemoved() === 0 ? 'tutorial' : 'locationStep';
  } catch {
    return 'locationStep';
  }
}

/** Where "Geç" and the tutorial's last button lead, also as "Kapat" and "Tamam". */
export function pageAfterTutorial(garage: Garage, reopened: boolean): Page | 'locationStep' {
  const page = openingPage(garage);
  return page === 'car' && !reopened ? 'locationStep' : page;
}

const FORMS: Page[] = ['setup', 'addCar', 'editForm', 'settingsEdit', 'fleetEdit'];

/**
 * A tap on the widget leads where the app opens, except away from the tutorial or a form with typed
 * values.
 */
export function pageAfterWidgetTap(current: Page, opening: Page, typed: boolean): Page {
  if (current === 'tutorial') return current;
  return typed && FORMS.includes(current) ? current : opening;
}

/**
 * Where a tap on the widget leads, and the car to open there. The URL names it as `://car/<id>`. A
 * page that is kept takes no car either, or its typed values could be saved to another one.
 */
export function afterWidgetTap(
  current: Page,
  opening: Page,
  typed: boolean,
  url: string,
): { page: Page; car?: number } {
  const page = pageAfterWidgetTap(current, opening, typed);
  // The scheme is the bundle id, which differs between builds.
  const car = Number(/^[^:/]+:\/\/car\/(\d+)$/.exec(url)?.[1]);
  return page === 'car' && Number.isSafeInteger(car) && car > 0 ? { page, car } : { page };
}

/** Where a tap on a due date's notification leads, and the car whose dates to show there. */
export function afterDueTap(
  current: Page,
  opening: Page,
  typed: boolean,
  car: number,
): { page: Page; papers?: number } {
  const page = pageAfterWidgetTap(current, opening, typed);
  return page === 'car' ? { page, papers: car } : { page };
}

/** The words on the tutorial's two buttons in its step 0, 1 or 2. */
export function tutorialButtons(step: number, reopened: boolean) {
  return {
    skip: reopened ? t('Kapat') : t('Geç'),
    button: step < 2 ? t('Sonraki') : reopened ? t('Tamam') : t('Devam'),
  };
}

/**
 * The opening over the main screen. 'waiting' holds the black screen until the app is seen,
 * 'returning' fades to it, as the main screen is in view by then.
 */
export type Opening = 'waiting' | 'playing' | 'returning' | undefined;

/** From this long in the background on, a return is greeted like a start. */
const AWAY_MS = 10 * 60 * 1000;

/**
 * Whether the opening plays: the first time the app is on screen, and on a later return after long
 * enough away. Only over the main screen, and never in the way of a driver who is busy.
 */
export function openingNow({
  page,
  onScreen,
  seen,
  awayMs,
  tapped,
  busy,
}: {
  page: Page;
  /** False while iOS runs the app in the background. */
  onScreen: boolean;
  /** Whether it was on screen before. */
  seen: boolean;
  /** How long it was in the background, once it was seen. */
  awayMs: number;
  /** A notification was tapped, which opens its form or page. */
  tapped: boolean;
  /** A form or another page is open in front of the main screen. */
  busy: boolean;
}): Opening {
  if (page !== 'car' || tapped || busy) return undefined;
  if (!seen) return onScreen ? 'playing' : 'waiting';
  return onScreen && awayMs >= AWAY_MS ? 'returning' : undefined;
}

/** The opening and what decides the next one. */
export type OpeningMemory = {
  opening: Opening;
  /** Whether the app was on screen yet. */
  seen: boolean;
  /** When it went to the background, until it is back. */
  leftAt?: number;
  /** A notification was tapped since then. */
  tapped: boolean;
};

/** The memory after the app reports a state, also the one it launches in. */
export function openingAfter(
  memory: OpeningMemory,
  { state, now, page, busy }: { state: string; now: number; page: Page; busy: boolean },
): OpeningMemory {
  const { seen, leftAt, tapped } = memory;
  if (seen && state === 'background') {
    return { opening: undefined, seen, leftAt: now, tapped: false };
  }
  // 'inactive' is no leaving (Control Center, the app switcher), so there is no coming back either.
  if (seen && (state !== 'active' || leftAt === undefined)) return memory;
  // iOS starts the app in the background for a trip.
  const onScreen = state !== 'background';
  const awayMs = now - (leftAt ?? now);
  return {
    opening: openingNow({ page, onScreen, seen, awayMs, tapped, busy }),
    seen: onScreen,
    tapped,
  };
}
