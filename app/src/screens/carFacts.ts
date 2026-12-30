import { subscribe } from '../db/changes';
import { loadHistory, readHistory, type SavedHistory } from '../db/history';
import { fleet } from '../db/fleet';
import { fuelState } from '../fuel/fuelState';
import { percentText, t } from '../i18n';
import { tankPercent } from './fuelPage';
import { rangeDisplay, tankDisplay } from './main';
import { number } from './trips';

/** What a car's card says about its fuel. */
export type CarFacts = {
  km: string;
  litres: string;
  percent: string;
  /** How full the tank is, from 0 to 1. */
  level: number;
  low: boolean;
  /** The same for VoiceOver. */
  spoken: string;
};

/** The same estimate as on the main screen. Null while the car's fuel level is unknown. */
export function factsOf(history: SavedHistory): CarFacts | null {
  const { fuel } = fuelState(history).estimate;
  if (!fuel) return null;
  const { tankLitres } = history.car;
  const { km, low } = rangeDisplay(fuel.rangeKm);
  const { target, label } = tankDisplay(fuel.litres, tankLitres);
  return {
    km: number(km),
    litres: number(fuel.litres, 1),
    percent: percentText(tankPercent(fuel.litres, tankLitres)),
    level: target,
    low,
    spoken: `${t('Tahmini menzil yaklaşık {km} km', { km })}, ${label}`,
  };
}

/** Kept until something changes, as the garage is drawn more often than that. */
const kept = new Map<number, SavedHistory | null>();
subscribe(() => kept.clear());

/** Any car's facts, not only those of the one on the main screen. */
export function carFacts(id: number): CarFacts | null {
  if (!kept.has(id)) kept.set(id, id === fleet().active ? readHistory() : loadHistory(id));
  const history = kept.get(id);
  return history ? factsOf(history) : null;
}
