import { fuelDisplay } from './main';
import { number } from './trips';
import { EXAMPLE } from './tutorialExample';

// Page 2 of the tutorial starts with this much in the example tank.
export const FILL_FROM = 14;
export const VOICE_LITRES = 6;
const LITRES_PER_SECOND = 15;
// A tick every this many litres, stronger from the second and third of these levels.
const TICK_LITRES = 2.4,
  MEDIUM_FROM = 26,
  STRONG_FROM = 38;

/** The tank after holding the pump button for `ms`. The pump stops by itself at full. */
export function litresAfter(litres: number, ms: number) {
  return Math.min(EXAMPLE.tankLitres, litres + (ms / 1000) * LITRES_PER_SECOND);
}

/** What the page says at this many litres. Only a full tank makes the level exact. */
export function fillState(litres: number) {
  const { tankLitres, per100Km } = EXAMPLE;
  const full = litres >= tankLitres;
  const shown = fuelDisplay({ litres, rangeKm: (litres / per100Km) * 100 }, tankLitres);
  return {
    full,
    added: number(litres - FILL_FROM, 1) + ' L',
    left: shown.litres!.left,
    empty: shown.litres!.empty,
    level: full ? 'Seviye kesin' : 'Seviye tahmini',
    km: shown.km!,
  };
}

export type FillTick = 'light' | 'medium' | 'strong' | 'full';

// The allowance keeps a level that lands on a tick from missing it by a rounding error.
const ticksUpTo = (litres: number) => Math.floor((litres - FILL_FROM) / TICK_LITRES + 1e-9);

/** The haptics for filling from one level to another. Reaching full is its own. */
export function fillTicks(before: number, after: number) {
  const ticks: FillTick[] = [];
  for (let i = ticksUpTo(before) + 1; i <= ticksUpTo(after); i++) {
    const at = FILL_FROM + i * TICK_LITRES;
    if (at > EXAMPLE.tankLitres - 1e-9) break;
    ticks.push(at < MEDIUM_FROM ? 'light' : at < STRONG_FROM ? 'medium' : 'strong');
  }
  if (before < EXAMPLE.tankLitres && after >= EXAMPLE.tankLitres) ticks.push('full');
  return ticks;
}
