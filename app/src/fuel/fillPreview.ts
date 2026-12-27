import { estimate, type FillUp, type FuelHistory } from 'fuel-engine';

/**
 * The fuel and range once this fill-up is saved, or null while the level stays unknown. The engine
 * works it out from the whole history, as scaling the rounded range is far off with little fuel.
 */
export function fillPreview(history: FuelHistory, fillUp: FillUp) {
  const { fuel } = estimate({ ...history, fillUps: [...history.fillUps, fillUp] });
  return fuel && { litres: fuel.litres, rangeKm: fuel.rangeKm };
}
