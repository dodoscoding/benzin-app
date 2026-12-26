import type { SavedCar } from '../db/rules';
import { rangeDisplay } from './main';
import { t } from '../i18n';

/** The fuel in the tutorial is made up, as a share of the driver's own tank. Nothing is saved. */
const START = 0.5;

export function exampleFuel(
  { tankLitres, averageConsumption }: Pick<SavedCar, 'tankLitres' | 'averageConsumption'>,
  share: number,
) {
  const full = share >= 1;
  const litres = share * tankLitres;
  return {
    full,
    litres,
    ...rangeDisplay((litres / averageConsumption) * 100),
    level: full ? t('Seviye kesin') : t('Seviye tahmini'),
  };
}

export const STATION = 0.25;

// Ten steps of 0.1 add up to just under 1.
const snapped = (value: number) => (value > 0.985 ? 1 : value);

/** VoiceOver drives this much further with one activation; the way is from 0 to 1. */
export function drivenByVoice(at: number) {
  return Math.min(1, at + 0.25);
}

/** The fuel left with the car this far along the road. */
export function driveShare(at: number) {
  return START - (START - STATION) * at;
}

const FILL_PER_SECOND = 0.3;

/** The tank after holding the pump for `ms`. It stops by itself at full. */
export function filledShare(from: number, ms: number) {
  return snapped(Math.min(1, from + (ms / 1000) * FILL_PER_SECOND));
}

/** VoiceOver gets a set amount from one activation, without holding. */
export function pumpedByVoice(share: number) {
  return Math.min(1, share + 0.25);
}

// The allowance keeps a level that lands on a tick from missing it by a rounding error.
const whole = (value: number) => Math.floor(value + 1e-9);

/** Ticks while driving, counted by the way, so that every car gets the same 18. */
export function driveTicks(before: number, after: number) {
  return whole(after * 18) - whole(before * 18);
}

export type FillTick = 'light' | 'medium' | 'strong' | 'full';

/** The haptics for filling from one share of the tank to another: one every twentieth. */
export function fillTicks(before: number, after: number) {
  const ticks: FillTick[] = [];
  for (let i = whole(before * 20) + 1; i <= whole(after * 20); i++) {
    ticks.push(i === 20 ? 'full' : i < 10 ? 'light' : i < 15 ? 'medium' : 'strong');
  }
  return ticks;
}

/** "Sonraki" waits for the station in step 1 and for a full tank in step 2. */
export function stepDone(step: number, at: number, share: number) {
  return step === 0 ? at >= 1 : step === 1 ? share >= 1 : true;
}

// iOS drops haptics that follow each other too closely.
const TICK_GAP_MS = 50;

/** When to play `count` haptics that are due now, after the last one already planned. */
export function tickTimes(count: number, now: number, last: number) {
  const first = Math.max(now, last + TICK_GAP_MS);
  return Array.from({ length: count }, (_, i) => first + i * TICK_GAP_MS);
}

/** From here the liquid covers the screen, and the page changes underneath. */
export const COVERED_AT = 0.42;
/** When the liquid has drained off again. */
export const CURTAIN_SECONDS = 1;

const ease = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2);
const part = (t: number, from: number, to: number) =>
  Math.min(1, Math.max(0, (t - from) / (to - from)));

/**
 * The share of the screen the liquid covers, t seconds after "Başla". It ends and starts past the
 * edges, so that no wave shows there.
 */
export function curtainLevel(t: number) {
  return -0.1 + 1.2 * (ease(part(t, 0, 0.4)) - ease(part(t, 0.48, 0.95)));
}
