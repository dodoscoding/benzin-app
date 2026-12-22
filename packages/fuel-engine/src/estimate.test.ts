import { describe, expect, it } from 'vitest';
import { estimate, tripFuel, type FuelHistory, type Trip } from './index';

const HOUR = 3_600_000;

/** A 50 L car with an entered average of 7, and nothing entered yet. */
function history(entries: Partial<FuelHistory> = {}): FuelHistory {
  return {
    car: { tankLitres: 50, averageConsumption: 7 },
    trips: [],
    fillUps: [],
    odometerReadings: [],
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

describe('odometer readings', () => {
  it('take off missing km at the entered average when there were no trips', () => {
    const { fuel } = estimate(
      history({
        fillUps: [fullAt(0)],
        odometerReadings: [
          { time: 0, km: 1000 },
          { time: 10 * HOUR, km: 1100 },
        ],
      }),
    );
    expect(fuel?.litres).toBeCloseTo(43);
  });

  it('take off only the km that no trip recorded', () => {
    const { fuel } = estimate(
      history({
        fillUps: [fullAt(0)],
        trips: [trip()],
        odometerReadings: [
          { time: 0, km: 1000 },
          { time: 10 * HOUR, km: 1300 },
        ],
      }),
    );
    expect(fuel?.litres).toBeCloseTo(32.15); // 300 km, all on the highway like the trip
  });

  it('leave trips in another car out of the comparison and the mix', () => {
    const { fuel } = estimate(
      history({
        fillUps: [fullAt(0)],
        trips: [trip({ distanceKm: 60, notMyCar: true })],
        odometerReadings: [
          { time: 0, km: 1000 },
          { time: 10 * HOUR, km: 1100 },
        ],
      }),
    );
    expect(fuel?.litres).toBeCloseTo(43); // as if there were no trips
  });

  it('give missing km the city and highway mix of their own period', () => {
    const { fuel } = estimate(
      history({
        fillUps: [fullAt(0)],
        trips: [
          trip({ distanceKm: 30, averageMovingKmh: 30 }),
          trip({ startedAt: 4 * HOUR, distanceKm: 70 }),
          trip({ startedAt: 11 * HOUR, distanceKm: 100, averageMovingKmh: 30 }), // after the period
        ],
        odometerReadings: [
          { time: 0, km: 1000 },
          { time: 10 * HOUR, km: 1200 },
        ],
      }),
    );
    // 60 km city and 140 km highway in the period, then 100 km city.
    expect(fuel?.litres).toBeCloseTo(28.23);
  });

  it('split a trip by time where the odometer was read', () => {
    const { fuel } = estimate(
      history({
        fillUps: [fullAt(0)],
        trips: [trip()],
        odometerReadings: [
          { time: 0, km: 1000 },
          { time: 2 * HOUR, km: 1150 },
        ],
      }),
    );
    expect(fuel?.litres).toBeCloseTo(35.125); // 100 of the 200 km were before it, so 50 are missing
  });

  it('spread missing km over the time between them, so a fill-up in between counts from its moment', () => {
    const { fuel } = estimate(
      history({
        fillUps: [fullAt(6 * HOUR)],
        odometerReadings: [
          { time: 0, km: 1000 },
          { time: 10 * HOUR, km: 1100 },
        ],
      }),
    );
    expect(fuel?.litres).toBeCloseTo(47.2); // 40 of the 100 km came after it
  });

  it('are compared in the order they happened, however they are listed', () => {
    const { fuel } = estimate(
      history({
        fillUps: [fullAt(0)],
        odometerReadings: [
          { time: 10 * HOUR, km: 1100 },
          { time: 0, km: 1000 },
        ],
      }),
    );
    expect(fuel?.litres).toBeCloseTo(43);
  });
});

describe('odometer readings at the same moment', () => {
  it('count as one, the highest', () => {
    const { fuel, warnings } = estimate(
      history({
        fillUps: [fullAt(0)],
        odometerReadings: [
          { time: 0, km: 1000 },
          { time: 10 * HOUR, km: 1100 },
          { time: 10 * HOUR, km: 1090 },
        ],
      }),
    );
    expect(fuel?.litres).toBeCloseTo(43);
    expect(warnings).toEqual([]);
  });
});

describe('trips longer than the odometer shows', () => {
  /** Trips of so many km recorded in a period where the odometer shows so many. */
  const compare = (recordedKm: number, shownKm: number) =>
    estimate(
      history({
        fillUps: [fullAt(0)],
        trips: [trip({ distanceKm: recordedKm })],
        odometerReadings: [
          { time: 0, km: 1000 },
          { time: 10 * HOUR, km: 1000 + shownKm },
        ],
      }),
    );

  it('change nothing and warn about another car when over 3% and over 2 km', () => {
    const { fuel, warnings } = compare(200, 190);
    expect(fuel?.litres).toBeCloseTo(38.1);
    expect(warnings).toEqual([{ kind: 'otherCar' }]);
  });

  it('are ignored up to 3%, and warned about just over it', () => {
    const { fuel, warnings } = compare(200, 194);
    expect(fuel?.litres).toBeCloseTo(38.1);
    expect(warnings).toEqual([]);
    expect(compare(200, 193.9).warnings).toEqual([{ kind: 'otherCar' }]);
  });

  it('are ignored up to 2 km, and warned about just over it', () => {
    expect(compare(20, 18).warnings).toEqual([]);
    expect(compare(20, 17.9).warnings).toEqual([{ kind: 'otherCar' }]);
  });

  it('are ignored at exactly the limits when the km are not round', () => {
    expect(compare(20.3, 18.3).warnings).toEqual([]); // 2 km
    expect(compare(130, 126.1).warnings).toEqual([]); // 3%
  });

  it('stop causing a warning once the trip is marked as not my car', () => {
    const bus = trip({ startedAt: 4 * HOUR, distanceKm: 30, averageMovingKmh: 30 });
    const withBus = (notMyCar: boolean) =>
      estimate(
        history({
          fillUps: [fullAt(0)],
          trips: [trip(), { ...bus, notMyCar }],
          odometerReadings: [
            { time: 0, km: 1000 },
            { time: 10 * HOUR, km: 1200 },
          ],
        }),
      );
    expect(withBus(false).warnings).toEqual([{ kind: 'otherCar' }]);
    expect(withBus(true).warnings).toEqual([]);
    expect(withBus(true).fuel?.litres).toBeCloseTo(38.1);
  });

  it('only cause a warning at the latest reading, which is compared with the one that warned', () => {
    const { fuel, warnings } = estimate(
      history({
        fillUps: [fullAt(0)],
        trips: [trip()],
        odometerReadings: [
          { time: 0, km: 1000 },
          { time: 10 * HOUR, km: 1100 },
          { time: 20 * HOUR, km: 1200 },
        ],
      }),
    );
    expect(warnings).toEqual([]);
    expect(fuel?.litres).toBeCloseTo(31.1); // 11.9 L for the trip, 7 L for 100 missing km
  });
});

describe('range', () => {
  it('uses 3/7 city and 4/7 highway when there are no trips', () => {
    const { fuel } = estimate(history({ fillUps: [fullAt(0)] }));
    expect(fuel?.rangeKm).toBe(710); // 50 L at 7 L/100 km
  });

  it('uses the city/highway mix of the trips, by distance', () => {
    const trips = [
      trip({ distanceKm: 100, averageMovingKmh: 30 }),
      trip({ startedAt: 4 * HOUR, distanceKm: 300 }),
    ];
    const { fuel } = estimate(history({ trips, fillUps: [fullAt(9 * HOUR)] }));
    expect(fuel?.rangeKm).toBe(760); // 1 km city to 3 km highway is 6.5625 L/100 km
  });

  it('uses the standard mix while the only trip has no distance yet', () => {
    const started = trip({ endedAt: HOUR, distanceKm: 0, averageMovingKmh: 0 });
    const { fuel } = estimate(history({ trips: [started], fillUps: [fullAt(0)] }));
    expect(fuel?.rangeKm).toBe(710);
  });

  it('leaves trips in another car out of the mix', () => {
    const trips = [trip(), trip({ startedAt: 4 * HOUR, averageMovingKmh: 30, notMyCar: true })];
    const { fuel } = estimate(history({ trips, fillUps: [fullAt(9 * HOUR)] }));
    expect(fuel?.rangeKm).toBe(840); // 50 L at 5.95 L/100 km
  });

  it('looks at the last 10 trips by time, however they are listed', () => {
    const at = (n: number, details: Partial<Trip> = {}) =>
      trip({ startedAt: n * 3 * HOUR, distanceKm: 100, ...details });
    const trips = [
      ...[11, 10, 9, 8, 7].map((n) => at(n)),
      at(1, { distanceKm: 1000, averageMovingKmh: 30 }), // the 11th from the end
      at(12, { averageMovingKmh: 30, notMyCar: true }), // takes no place among the 10
      at(2, { averageMovingKmh: 30 }),
      ...[3, 4, 5, 6].map((n) => at(n)),
    ];
    const { fuel } = estimate(history({ trips, fillUps: [fullAt(99 * HOUR)] }));
    expect(fuel?.rangeKm).toBe(810); // 1 in 10 km in the city is 6.195 L/100 km
  });
});

describe('lowest and highest level', () => {
  it('are 5% of the tank away after a level reading', () => {
    const { fuel } = estimate(history({ levelReadings: [{ time: 0, level: 0.5 }] }));
    expect(fuel?.lowest).toBeCloseTo(22.5);
    expect(fuel?.highest).toBeCloseTo(27.5);
  });

  it('are 2% of the tank below full, and never above it, after a full fill-up', () => {
    const levelReadings = [{ time: 0, level: 0.5 }];
    const { fuel } = estimate(history({ levelReadings, fillUps: [fullAt(HOUR)] }));
    expect(fuel?.lowest).toBeCloseTo(49);
    expect(fuel?.highest).toBe(50);
  });

  it('are never below empty', () => {
    const { fuel } = estimate(history({ levelReadings: [{ time: 0, level: 0.02 }] }));
    expect(fuel?.lowest).toBe(0);
    expect(fuel?.highest).toBeCloseTo(3.5);
  });

  it('move away by 20% of the fuel used since', () => {
    const { fuel } = estimate(history({ fillUps: [fullAt(0)], trips: [trip()] }));
    expect(fuel?.litres).toBeCloseTo(38.1);
    expect(fuel?.lowest).toBeCloseTo(34.72); // 1 L, and 20% of 11.9 L
    expect(fuel?.highest).toBeCloseTo(41.48);
  });

  it('count the fuel used from the latest full fill-up or level reading', () => {
    const trips = [trip()];
    const levelReadings = [{ time: 4 * HOUR, level: 0.5 }];
    const read = estimate(history({ fillUps: [fullAt(0)], trips, levelReadings })).fuel;
    expect(read?.lowest).toBeCloseTo(22.5);
    const filled = estimate(history({ fillUps: [fullAt(0), fullAt(4 * HOUR)], trips })).fuel;
    expect(filled?.lowest).toBeCloseTo(49);
  });

  it('stay as far away after a partial fill-up', () => {
    const fillUps = [fullAt(0), { time: 4 * HOUR, litres: 5, full: false }];
    const { fuel } = estimate(history({ fillUps, trips: [trip()] }));
    expect(fuel?.lowest).toBeCloseTo(39.72); // 43.1 L, less the same 3.38 L
    expect(fuel?.highest).toBeCloseTo(46.48);
  });
});

describe('range and margin with odometer readings', () => {
  const odometerReadings = [
    { time: 0, km: 1000 },
    { time: 10 * HOUR, km: 1100 },
  ];

  it('count missing km as fuel used since the last fill-up', () => {
    const { fuel } = estimate(history({ fillUps: [fullAt(0)], odometerReadings }));
    expect(fuel?.lowest).toBeCloseTo(40.6); // 43 L, less 1 L and 20% of 7 L
    expect(fuel?.highest).toBeCloseTo(45.4);
  });

  it('keep the margin when a reading is accepted', () => {
    const { fuel, lastCorrection } = estimate(
      history({
        fillUps: [fullAt(0)],
        trips: [trip()],
        odometerReadings: [
          { time: 0, km: 1000 },
          { time: 4 * HOUR, km: 1200 },
        ],
      }),
    );
    expect(lastCorrection?.kind).toBe('odometerReading');
    expect(fuel?.lowest).toBeCloseTo(34.72); // 38.1 L, less 1 L and 20% of 11.9 L
    expect(fuel?.highest).toBeCloseTo(41.48);
  });

  it('leave missing km out of the recent mix', () => {
    const trips = [trip({ startedAt: 11 * HOUR })];
    const { fuel } = estimate(history({ fillUps: [fullAt(0)], trips, odometerReadings }));
    expect(fuel?.rangeKm).toBe(520); // 31.1 L at 5.95 L/100 km
  });
});

describe('span', () => {
  it('covers doubt about the level and about consumption', () => {
    const { fuel } = estimate(history({ fillUps: [fullAt(0)] }));
    expect(fuel?.span.lowest).toBeCloseTo(583.33); // 49 L at 8.4 L/100 km
    expect(fuel?.span.highest).toBeCloseTo(892.86); // 50 L at 5.6 L/100 km
  });

  it('follows the level and the mix after 200 km of highway', () => {
    const { fuel } = estimate(history({ fillUps: [fullAt(0)], trips: [trip()] }));
    expect(fuel?.rangeKm).toBe(640);
    expect(fuel?.span.lowest).toBeCloseTo(486.27); // 34.72 L at 7.14 L/100 km
    expect(fuel?.span.highest).toBeCloseTo(871.43); // 41.48 L at 4.76 L/100 km
  });
});

describe('low fuel', () => {
  it('is a rounded range below 100 km', () => {
    const at = (level: number) => estimate(history({ levelReadings: [{ time: 0, level }] })).fuel;
    expect(at(0.1328)).toMatchObject({ rangeKm: 90, lowFuel: true }); // 94.9 km
    expect(at(0.1332)).toMatchObject({ rangeKm: 100, lowFuel: false }); // 95.1 km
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

describe('last correction by odometer', () => {
  const lastCorrection = (lastKm: number, entries: Partial<FuelHistory> = {}) =>
    estimate(
      history({
        fillUps: [fullAt(HOUR)],
        odometerReadings: [
          { time: 0, km: 1000 },
          { time: 10 * HOUR, km: lastKm },
        ],
        ...entries,
      }),
    ).lastCorrection;

  it('is an accepted reading', () => {
    expect(lastCorrection(1100)).toEqual({ time: 10 * HOUR, kind: 'odometerReading' });
  });

  it('is not a reading that causes a warning', () => {
    expect(lastCorrection(1100, { trips: [trip()] })).toEqual({ time: HOUR, kind: 'fullFillUp' });
  });

  it('is still missing while the level is unknown', () => {
    expect(lastCorrection(1100, { fillUps: [] })).toBeNull();
  });

  it('is not the first reading, which has nothing to compare with', () => {
    const odometerReadings = [{ time: 10 * HOUR, km: 1100 }];
    expect(lastCorrection(1100, { odometerReadings })).toEqual({ time: HOUR, kind: 'fullFillUp' });
  });

  it('is the fill-up or level reading entered at the same moment', () => {
    const fillUps = [fullAt(10 * HOUR)];
    const levelReadings = [{ time: 10 * HOUR, level: 0.5 }];
    expect(lastCorrection(1100, { fillUps })?.kind).toBe('fullFillUp');
    expect(lastCorrection(1100, { levelReadings })?.kind).toBe('levelReading');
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
