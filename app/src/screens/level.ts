import {
  percentText,
  t,
} from '../i18n'; /** The level is set in steps of 5%, from 0 ("Boş") to 1 ("Dolu"). Null is no choice. */
export const LEVEL_STEPS = 20;

export const levelName = (level: number | null) =>
  level === null
    ? t('Seçilmedi')
    : level === 0
      ? t('Boş')
      : level === 1
        ? t('Dolu')
        : percentText(Math.round(level * 100));

/** One step down or up. The first step from no choice goes to the middle. */
export const stepLevel = (level: number | null, step: -1 | 1) =>
  level === null
    ? 0.5
    : Math.max(0, Math.min(LEVEL_STEPS, Math.round(level * LEVEL_STEPS) + step)) / LEVEL_STEPS;
