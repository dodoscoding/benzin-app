import { describe, expect, it } from 'vitest';
import { estimate, tripFuel, type FuelHistory, type Trip } from './index';

const HOUR = 3_600_000;

/** A 50 L car with an entered average of 7, and nothing entered yet. */
function history(entries: Partial<FuelHistory> = {}): FuelHistory {
  return {
    car: { tankLitres: 50, averageConsumption: 7 },
    trips: [],
    fillUps: [],
    levelReadings: [],
    ...entries,
  };
}

/** A two-hour trip, 200 km on the highway unless told otherwise. */
function trip(details: Partial<Trip> = {}): Trip {
  const startedAt = details.startedAt ?? HOUR;
  return {
    startedAt,
    endedAt: startedAt + 2 * HOUR,
    distanceKm: 200,
    averageMovingKmh: 100,
    notMyCar: false,
    ...details,
  };
}

const fullAt = (time: number, litres = 30) => ({ time, litres, full: true });

describe('fuel level', () => {
  it('is unknown without entries', () => {
    expect(estimate(history()).fuel).toBeNull();
  });

  it('is what a level reading says', () => {
    const { fuel } = estimate(history({ levelReadings: [{ time: 0, level: 0.5 }] }));
    expect(fuel?.litres).toBeCloseTo(25);
  });

  it('is the tank size after a full fill-up, whatever was pumped', () => {
    const { fuel } = estimate(history({ fillUps: [{ time: 0, litres: 30, full: true }] }));
    expect(fuel?.litres).toBeCloseTo(50);
  });

  it('stays unknown after only a partial fill-up', () => {
    const { fuel } = estimate(history({ fillUps: [{ time: 0, litres: 30, full: false }] }));
    expect(fuel).toBeNull();
  });

  it('rises by the litres of a partial fill-up', () => {
    const { fuel } = estimate(
      history({
        levelReadings: [{ time: 0, level: 0.5 }],
        fillUps: [{ time: HOUR, litres: 10, full: false }],
      }),
    );
    expect(fuel?.litres).toBeCloseTo(35);
  });

  it('falls by the highway consumption at 60 km/h', () => {
    const trips = [trip({ distanceKm: 100, averageMovingKmh: 60 })];
    const { fuel } = estimate(history({ fillUps: [fullAt(0)], trips }));
    expect(fuel?.litres).toBeCloseTo(44.05);
  });

  it('falls by the city consumption just below 60 km/h', () => {
    const trips = [trip({ distanceKm: 100, averageMovingKmh: 59.9 })];
    const { fuel } = estimate(history({ fillUps: [fullAt(0)], trips }));
    expect(fuel?.litres).toBeCloseTo(41.6);
  });

  it('ignores trips in another car', () => {
    const trips = [trip({ notMyCar: true })];
    const { fuel } = estimate(history({ fillUps: [fullAt(0)], trips }));
    expect(fuel?.litres).toBeCloseTo(50);
  });

  it('does not count a trip that ended before the level was known', () => {
    const { fuel } = estimate(history({ fillUps: [fullAt(4 * HOUR)], trips: [trip()] }));
    expect(fuel?.litres).toBeCloseTo(50);
  });

  it('uses entries in the order they happened, however they are listed', () => {
    const { fuel } = estimate(
      history({
        levelReadings: [
          { time: 6 * HOUR, level: 0.4 },
          { time: 0, level: 0.8 },
        ],
        fillUps: [
          { time: 7 * HOUR, litres: 5, full: false },
          { time: 5 * HOUR, litres: 10, full: false },
        ],
      }),
    );
    expect(fuel?.litres).toBeCloseTo(25);
  });

  it('splits a trip by time where the tank was filled', () => {
    const { fuel } = estimate(history({ fillUps: [fullAt(2 * HOUR)], trips: [trip()] }));
    expect(fuel?.litres).toBeCloseTo(44.05); // halfway through 200 km
  });

  it('never rises above full, also in the middle of a trip', () => {
    const { fuel } = estimate(
      history({
        fillUps: [fullAt(0), { time: 2 * HOUR, litres: 10, full: false }],
        trips: [trip()],
      }),
    );
    expect(fuel?.litres).toBeCloseTo(44.05); // 44.05 + 10 is over 50, then 100 km more
  });

  it('never falls below empty, so a later fill-up counts in full', () => {
    const { fuel } = estimate(
      history({
        levelReadings: [{ time: 0, level: 0.1 }],
        trips: [trip()],
        fillUps: [{ time: 4 * HOUR, litres: 10, full: false }],
      }),
    );
    expect(fuel?.litres).toBeCloseTo(10);
  });

  it('puts a level reading after a fill-up at the same moment', () => {
    const { fuel } = estimate(
      history({ levelReadings: [{ time: 0, level: 0.9 }], fillUps: [fullAt(0)] }),
    );
    expect(fuel?.litres).toBeCloseTo(45);
  });

  it('puts a trip that ends at the moment of a fill-up before it, and one that starts then after', () => {
    const trips = [trip(), trip({ startedAt: 3 * HOUR })];
    const { fuel } = estimate(history({ fillUps: [fullAt(3 * HOUR)], trips }));
    expect(fuel?.litres).toBeCloseTo(38.1);
  });

  it('counts a trip in progress, from its very first point', () => {
    const started = trip({ endedAt: HOUR, distanceKm: 0, averageMovingKmh: 0 });
    const underway = trip({ endedAt: 2 * HOUR, distanceKm: 100 });
    const at = (current: Trip) => estimate(history({ fillUps: [fullAt(0)], trips: [current] })).fuel;
    expect(at(started)?.litres).toBeCloseTo(50);
    expect(at(underway)?.litres).toBeCloseTo(44.05);
  });
});

describe('consumption', () => {
  it('starts from the entered average, higher in the city and lower on the highway', () => {
    const { consumption } = estimate(history());
    expect(consumption.city).toBeCloseTo(8.4);
    expect(consumption.highway).toBeCloseTo(5.95);
  });
});

describe('pump errors', () => {
  it('compare each full fill-up with the level expected before it', () => {
    const { pumpErrors } = estimate(
      history({
        fillUps: [fullAt(0), fullAt(4 * HOUR, 10), fullAt(8 * HOUR, 14)],
        trips: [trip(), trip({ startedAt: 5 * HOUR })],
      }),
    );
    // Both times 38.1 L was expected: 1.9 L short of full, then 2.1 L over.
    expect(pumpErrors.map((e) => e.time)).toEqual([4 * HOUR, 8 * HOUR]);
    expect(pumpErrors[0].error).toBeCloseTo(0.038, 4);
    expect(pumpErrors[1].error).toBeCloseTo(0.042, 4);
  });
});

describe('last correction', () => {
  it('is missing until the level has been confirmed', () => {
    const fillUps = [{ time: 0, litres: 10, full: false }];
    expect(estimate(history({ fillUps })).lastCorrection).toBeNull();
  });

  it('is the latest full fill-up or level reading, not a later partial fill-up', () => {
    const levelReadings = [{ time: HOUR, level: 0.5 }];
    const partial = { time: 9 * HOUR, litres: 10, full: false };
    expect(estimate(history({ levelReadings, fillUps: [fullAt(0), partial] })).lastCorrection).toEqual(
      { time: HOUR, kind: 'levelReading' },
    );
    expect(
      estimate(history({ levelReadings, fillUps: [fullAt(2 * HOUR), partial] })).lastCorrection,
    ).toEqual({ time: 2 * HOUR, kind: 'fullFillUp' });
  });
});

describe('tripFuel', () => {
  const consumption = { city: 10, highway: 5 };

  it('uses the consumption of the kind of trip', () => {
    expect(tripFuel(trip({ distanceKm: 30, averageMovingKmh: 59.9 }), consumption)).toBeCloseTo(3);
    expect(tripFuel(trip({ distanceKm: 30, averageMovingKmh: 60 }), consumption)).toBeCloseTo(1.5);
  });

  it('is nothing for a trip in another car', () => {
    expect(tripFuel(trip({ notMyCar: true }), consumption)).toBe(0);
  });
});
