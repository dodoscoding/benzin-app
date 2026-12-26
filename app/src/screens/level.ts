/** The level gauge has nine positions: 0 ("Boş") to 1 ("Dolu") in steps of 1/8. Null is no choice. */
export const LEVEL_NAMES = ['Boş', '1/8', '1/4', '3/8', '1/2', '5/8', '3/4', '7/8', 'Dolu'];
const STEPS = LEVEL_NAMES.length - 1;

export const levelName = (level: number | null) =>
  level === null ? 'Seçilmedi' : LEVEL_NAMES[level * STEPS];

/** One step down or up. The first step from no choice goes to the middle. */
export const stepLevel = (level: number | null, step: -1 | 1) =>
  level === null ? 0.5 : Math.max(0, Math.min(STEPS, level * STEPS + step)) / STEPS;

/** The position nearest to a finger on a gauge of the given width, also when it slid past an end. */
export const levelAt = (x: number, width: number) =>
  Math.max(0, Math.min(STEPS, Math.round((x / width) * STEPS))) / STEPS;
