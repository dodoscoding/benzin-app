import type { Fill } from './entries';
import { date, number } from './trips';

// Subset of the fuel-engine output in #28 used by this screen.
export type Fuel = {
  litres: number;
  lowest: number;
  highest: number;
  rangeKm: number;
  span: { lowest: number; highest: number };
  lowFuel: boolean;
};
export type FuelPageEstimate = {
  fuel: Fuel | null;
  consumption: { city: number; highway: number };
  lastCorrection: { time: number } | null;
};

export function fuelDate(time: number, now: number) {
  if (date(time) === date(now)) return 'Bugün';
  const d = new Date(time);
  if (d.getFullYear() !== new Date(now).getFullYear()) return date(time);
  return d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
}

export function fuelPageData(estimate: FuelPageEstimate, fillUps: readonly Fill[], now: number) {
  const { fuel, consumption, lastCorrection } = estimate;
  return {
    span: fuel
      ? number(Math.round(fuel.span.lowest)) + '–' + number(Math.round(fuel.span.highest)) + ' km'
      : null,
    city: number(consumption.city, 1) + ' L/100 km',
    highway: number(consumption.highway, 1) + ' L/100 km',
    correction: lastCorrection ? fuelDate(lastCorrection.time, now) : 'Henüz yok',
    fills: [...fillUps].sort((a, b) => b.time - a.time),
  };
}
