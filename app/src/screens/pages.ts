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

/**
 * Where the app opens: the main screen, or the welcome screen while there is no car. A failed read
 * opens the test page, which shows the error.
 */
export function openingPage(readCar: () => unknown): { page: Page; error: string } {
  try {
    return { page: readCar() ? 'car' : 'welcome', error: '' };
  } catch (e) {
    return { page: undefined, error: String(e) };
  }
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
export function pageAfterTutorial(car: unknown): Page {
  return car ? 'car' : 'carForm';
}

/**
 * The words on the tutorial's buttons, and the page the bottom one goes to. Without one it leaves the
 * tutorial. A tutorial of one page has nothing to finish yet, so it says "Sonraki".
 */
export function tutorialButtons(
  index: number,
  count: number,
  reopened: boolean,
): { skip: string; button: string; next?: number } {
  const skip = reopened ? 'Kapat' : 'Geç';
  if (index < count - 1) return { skip, button: 'Sonraki', next: index + 1 };
  return { skip, button: count === 1 ? 'Sonraki' : reopened ? 'Tamam' : 'Aracını ekle' };
}

/**
 * Where "Vazgeç" leads. The level form returns to the main screen, the car form to the test page it
 * was opened from, and without a car to the welcome screen.
 */
export function pageAfterCarForm(form: 'carForm' | 'levelForm', car: unknown): Page {
  if (form === 'levelForm') return 'car';
  return car ? undefined : 'welcome';
}

/**
 * What the test page's "Takibi başlat" does. Without a car nothing is recorded, and iOS may only ask
 * after the explanation.
 */
export function startStep(car: unknown, neverAsked: boolean): 'needsCar' | 'explain' | 'start' {
  if (!car) return 'needsCar';
  return neverAsked ? 'explain' : 'start';
}
