/** Which page App shows. Without one it is the test page. */
export type Page = 'car' | 'carForm' | 'levelForm' | 'locationIntro' | 'settings' | undefined;

/**
 * Where the app opens: the main screen, or the car form while there is no car. A failed read opens
 * the test page, which shows the error.
 */
export function openingPage(readCar: () => unknown): { page: Page; error: string } {
  try {
    return { page: readCar() ? 'car' : 'carForm', error: '' };
  } catch (e) {
    return { page: undefined, error: String(e) };
  }
}

/** A tap on the widget leads where the app opens, except away from a form with typed values. */
export function pageAfterWidgetTap(current: Page, opening: Page, typed: boolean): Page {
  return typed && (current === 'carForm' || current === 'levelForm') ? current : opening;
}

/**
 * What the test page's "Takibi başlat" does. Without a car nothing is recorded, and iOS may only ask
 * after the explanation.
 */
export function startStep(car: unknown, neverAsked: boolean): 'needsCar' | 'explain' | 'start' {
  if (!car) return 'needsCar';
  return neverAsked ? 'explain' : 'start';
}
