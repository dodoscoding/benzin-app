import {
  CITY_SHARE,
  CONSUMPTION_DOUBT,
  HIGHWAY_SHARE,
  LATER_CORRECTION,
  LEARNING_SHARE,
  MAX_RATIO,
  MIN_RATIO,
  ROUNDING,
} from './constants';
import { isHighway, tripFuel } from './trip';
import type { Car, Consumption, FillUp, Trip, Warning } from './types';

/** What happened since the full fill-up that started a learning interval. */
type LearningInterval = {
  pumped: number; // litres really used, once the tank is full again
  km: number;
  predicted: Consumption; // litres expected per kind of driving
};

/** What is known about the car's own consumption so far. */
export type Learning = {
  consumption: Consumption;
  learnedIntervals: number;
  interval: LearningInterval | null; // null until the first full fill-up
  warning: Warning | null; // about the latest interval that was large enough to judge
};

export function startLearning(car: Car): Learning {
  return {
    consumption: {
      city: car.averageConsumption * CITY_SHARE,
      highway: car.averageConsumption * HIGHWAY_SHARE,
    },
    learnedIntervals: 0,
    interval: null,
    warning: null,
  };
}

/** The share the consumption could be off by, which falls with each learned interval. */
export function consumptionDoubt({ learnedIntervals }: Learning): number {
  return CONSUMPTION_DOUBT[Math.min(learnedIntervals, CONSUMPTION_DOUBT.length - 1)];
}

/** Adds driving to the current interval, if there is one. */
export function learnFromDriving({ interval, consumption }: Learning, trip: Trip) {
  if (!interval) return;
  interval.km += trip.distanceKm;
  interval.predicted[isHighway(trip) ? 'highway' : 'city'] += tripFuel(trip, consumption);
}

/** Adds the litres to the current interval. A full fill-up ends it, unless too little was used. */
export function learnFromFillUp(learning: Learning, fillUp: FillUp, tankLitres: number) {
  const { interval } = learning;
  if (interval) interval.pumped += fillUp.litres;
  if (!fillUp.full) return;
  if (interval) {
    if (interval.pumped < LEARNING_SHARE * tankLitres - ROUNDING) return;
    judge(learning, interval);
  }
  learning.interval = { pumped: 0, km: 0, predicted: { city: 0, highway: 0 } };
}

/** Corrects each kind of consumption by its share of the predicted fuel, or warns when the use can't be right. */
function judge(learning: Learning, { pumped, km, predicted }: LearningInterval) {
  const total = predicted.city + predicted.highway;
  const ratio = pumped / total; // Infinity without km
  if (ratio < MIN_RATIO - ROUNDING || ratio > MAX_RATIO + ROUNDING) {
    const measuredConsumption = km === 0 ? null : (pumped / km) * 100;
    learning.warning = { kind: 'checkEntries', measuredConsumption };
    return;
  }

  const { consumption, learnedIntervals } = learning;
  const weight = learnedIntervals === 0 ? 1 : LATER_CORRECTION;
  const city = predicted.city / total;
  const highway = predicted.highway / total;
  // Dividing by the squares makes a correction in full exact for this interval.
  const step = (weight * (ratio - 1)) / (city ** 2 + highway ** 2);
  learning.consumption = {
    city: consumption.city * (1 + step * city),
    highway: consumption.highway * (1 + step * highway),
  };
  learning.learnedIntervals += 1;
  learning.warning = null;
}
