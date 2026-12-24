/** Which page App shows. Without one it is the test page. */
export type Page =
  'welcome' | 'car' | 'carForm' | 'levelForm' | 'locationIntro' | 'settings' | undefined;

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

/** Whether the opening plays at a start, which only the main screen has. */
export function playsOpening(page: Page) {
  return page === 'car';
}

/** A tap on the widget leads where the app opens, except away from a form with typed values. */
export function pageAfterWidgetTap(current: Page, opening: Page, typed: boolean): Page {
  return typed && (current === 'carForm' || current === 'levelForm') ? current : opening;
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
