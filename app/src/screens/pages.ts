/** Which page App shows. Without one it is the test page. */
export type Page =
  | 'welcome'
  | 'tutorial'
  | 'car'
  | 'carForm'
  | 'levelForm'
  | 'locationIntro'
  | 'settings'
  | undefined;

type Destination = { page: Page; error: string };

/** A failed read of the history opens the test page, which shows the error. */
function pageByCar(readCar: () => unknown, choose: (car: unknown) => Page): Destination {
  try {
    return { page: choose(readCar()), error: '' };
  } catch (e) {
    return { page: undefined, error: String(e) };
  }
}

/** Where the app opens: the main screen, or the welcome screen while there is no car. */
export function openingPage(readCar: () => unknown): Destination {
  return pageByCar(readCar, (car) => (car ? 'car' : 'welcome'));
}

/**
 * A tap on the widget leads where the app opens, except away from the tutorial or a form with typed
 * values.
 */
export function pageAfterWidgetTap(current: Page, opening: Page, typed: boolean): Page {
  if (current === 'tutorial') return current;
  return typed && (current === 'carForm' || current === 'levelForm') ? current : opening;
}

/** Where "Geç" and the tutorial's last button lead, also as "Kapat" and "Tamam". */
export function pageAfterTutorial(readCar: () => unknown): Destination {
  return pageByCar(readCar, (car) => (car ? 'car' : 'carForm'));
}

/**
 * The words on the tutorial's buttons, and the page the bottom one goes to. Without one it leaves the
 * tutorial.
 */
export function tutorialButtons(
  index: number,
  count: number,
  reopened: boolean,
): { skip: string; button: string; next?: number } {
  const skip = reopened ? 'Kapat' : 'Geç';
  if (index < count - 1) return { skip, button: 'Sonraki', next: index + 1 };
  return { skip, button: reopened ? 'Tamam' : 'Aracını ekle' };
}

/**
 * Where "Vazgeç" leads. The level form returns to the main screen, the car form to the test page it
 * was opened from, and without a car to the welcome screen.
 */
export function pageAfterCarForm(
  form: 'carForm' | 'levelForm',
  readCar: () => unknown,
): Destination {
  if (form === 'levelForm') return { page: 'car', error: '' };
  return pageByCar(readCar, (car) => (car ? undefined : 'welcome'));
}

/**
 * What the test page's "Takibi başlat" does. Without a car nothing is recorded, and iOS may only ask
 * after the explanation.
 */
export function startStep(car: unknown, neverAsked: boolean): 'needsCar' | 'explain' | 'start' {
  if (!car) return 'needsCar';
  return neverAsked ? 'explain' : 'start';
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
  /** A station question's notification was tapped, which opens its form. */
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
