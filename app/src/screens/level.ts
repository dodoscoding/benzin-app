/** The level is set in steps of 5%, from 0 ("Boş") to 1 ("Dolu"). Null is no choice. */
export const LEVEL_STEPS = 20;

export const levelName = (level: number | null) =>
  level === null
    ? 'Seçilmedi'
    : level === 0
      ? 'Boş'
      : level === 1
        ? 'Dolu'
        : `%${Math.round(level * 100)}`;

const QUARTERS = ['Boş', '¼', '½', '¾', 'Dolu'];
/** What stands under the ruler's long marks, as on a car's gauge. */
export const levelMark = (step: number) => QUARTERS[(step / LEVEL_STEPS) * 4] ?? '';

/** One step down or up. The first step from no choice goes to the middle. */
export const stepLevel = (level: number | null, step: -1 | 1) =>
  level === null
    ? 0.5
    : Math.max(0, Math.min(LEVEL_STEPS, Math.round(level * LEVEL_STEPS) + step)) / LEVEL_STEPS;
