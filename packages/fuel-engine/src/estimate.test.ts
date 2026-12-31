import { describe, expect, it } from 'vitest';
import { estimate, kmBetween, tripFuel, type FuelHistory, type Trip } from './index';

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
const partial = (time: number, litres: number) => ({ time, litres, full: false });

/** A two-hour trip in the city. */
const cityTrip = (startedAt: number, distanceKm: number) =>
  trip({ startedAt, distanceKm, averageMovingKmh: 30 });

/** Drives 250 km in the city before each full fill-up, which is 21 L before learning. */
function cityTanks(litres: readonly number[], entries: Partial<FuelHistory> = {}): FuelHistory {
  return history({
    fillUps: [fullAt(0), ...litres.map((pumped, i) => fullAt((i + 1) * 4 * HOUR, pumped))],
    trips: litres.map((_, i) => cityTrip((i * 4 + 1) * HOUR, 250)),
    ...entries,
  });
}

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

/** 100 km on the highway, two hours standing, then 100 km more. */
const tripWithStop = () =>
  trip({ endedAt: 5 * HOUR, stops: [{ from: 2 * HOUR, until: 4 * HOUR }] });

describe('a stop on the way', () => {
  it('has all the driving after it still to come when the tank is filled during it', () => {
    const fillUps = [fullAt(3.5 * HOUR)];
    const { fuel } = estimate(history({ fillUps, trips: [tripWithStop()] }));
    expect(fuel?.litres).toBeCloseTo(44.05); // 100 km of highway
  });

  it('has all the driving before it done when the odometer is read during it', () => {
    const odometerReadings = [
      { time: 0, km: 1000 },
      { time: 3.5 * HOUR, km: 1100 },
    ];
    const { fuel, warnings } = estimate(
      history({ fillUps: [fullAt(0)], trips: [tripWithStop()], odometerReadings }),
    );
    expect(warnings).toEqual([]);
    expect(fuel?.litres).toBeCloseTo(38.1); // 200 km of highway, none missing
  });
});

describe('the km between two moments', () => {
  it('are spread over the driving time, and over the whole time without stops', () => {
    expect(kmBetween(tripWithStop(), HOUR, 2.5 * HOUR)).toBe(100);
    expect(kmBetween(trip({ endedAt: 5 * HOUR }), HOUR, 2.5 * HOUR)).toBe(75);
  });

  it('count only the part of a stop that falls within the trip', () => {
    const stops = [{ from: 0, until: 2 * HOUR }]; // the trip starts an hour in
    expect(kmBetween(trip({ endedAt: 4 * HOUR, stops }), 2 * HOUR, 3 * HOUR)).toBe(100);
  });

  it('are spread over the whole time when the stops leave none to drive in', () => {
    const stops = [{ from: 0, until: 6 * HOUR }];
    expect(kmBetween(trip({ stops }), HOUR, 2 * HOUR)).toBe(100);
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

  it('take off missing km even when they are few', () => {
    const { fuel } = estimate(
      history({
        fillUps: [fullAt(0)],
        trips: [trip()],
        odometerReadings: [
          { time: 0, km: 1000 },
          { time: 10 * HOUR, km: 1201 },
        ],
      }),
    );
    expect(fuel?.litres).toBeCloseTo(38.04); // 201 km on the highway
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

describe('a tank of another size', () => {
  const car = { tankLitres: 40, averageConsumption: 7 };

  it('sets the level and the 5% margin of a level reading', () => {
    const { fuel } = estimate(history({ car, levelReadings: [{ time: 0, level: 0.5 }] }));
    expect(fuel?.litres).toBeCloseTo(20);
    expect(fuel?.lowest).toBeCloseTo(18);
    expect(fuel?.highest).toBeCloseTo(22);
  });

  it('sets the level and the 2% margin of a full fill-up', () => {
    const { fuel } = estimate(history({ car, fillUps: [fullAt(0)] }));
    expect(fuel?.litres).toBeCloseTo(40);
    expect(fuel?.lowest).toBeCloseTo(39.2);
    expect(fuel?.highest).toBeCloseTo(40);
  });

  it('limits what a partial fill-up can add', () => {
    const levelReadings = [{ time: 0, level: 0.9 }];
    const { fuel } = estimate(history({ car, levelReadings, fillUps: [partial(HOUR, 10)] }));
    expect(fuel?.litres).toBeCloseTo(40);
  });

  it('is what a pump error is a share of', () => {
    const fillUps = [fullAt(0), fullAt(4 * HOUR, 10)];
    const { pumpErrors } = estimate(history({ car, fillUps, trips: [trip()] }));
    expect(pumpErrors[0].error).toBeCloseTo(0.0475, 4); // 28.1 L expected, so 1.9 L short of 40 L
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

describe('learning', () => {
  it('makes the first interval exact, mostly through the kind of driving done most', () => {
    const { consumption } = estimate(
      history({
        fillUps: [fullAt(0), fullAt(9 * HOUR, 45)],
        trips: [cityTrip(HOUR, 400), trip({ startedAt: 4 * HOUR, distanceKm: 100 })],
      }),
    );
    expect(consumption.city).toBeCloseTo(9.72);
    expect(consumption.highway).toBeCloseTo(6.12);
    expect(4 * consumption.city + consumption.highway).toBeCloseTo(45);
  });

  it('needs at least 25% of the tank', () => {
    const after150km = (litres: number) =>
      estimate(
        history({ fillUps: [fullAt(0), fullAt(4 * HOUR, litres)], trips: [cityTrip(HOUR, 150)] }),
      );
    expect(after150km(12.5).consumption.city).toBeCloseTo(8.333); // 12.5 L over 150 km
    expect(after150km(12.4).consumption.city).toBeCloseTo(8.4);
    expect(after150km(12.4).fuel?.litres).toBeCloseTo(50);
  });

  it('needs no more than that when it was pumped in parts', () => {
    const fillUps = [fullAt(0), partial(HOUR, 3.3), partial(2 * HOUR, 5.1), fullAt(4 * HOUR, 4.1)];
    const { consumption } = estimate(history({ fillUps, trips: [cityTrip(HOUR, 150)] }));
    expect(consumption.city).toBeCloseTo(8.333); // 12.5 L over 150 km
  });

  it('joins an interval that was too small to the next one', () => {
    const { consumption } = estimate(
      history({
        fillUps: [fullAt(0), fullAt(4 * HOUR, 12.4), fullAt(8 * HOUR, 14)],
        trips: [cityTrip(HOUR, 150), cityTrip(5 * HOUR, 150)],
      }),
    );
    expect(consumption.city).toBeCloseTo(8.8); // 26.4 L over 300 km
  });

  it('adjusts by half after the first time', () => {
    const city = (...litres: number[]) => estimate(cityTanks(litres)).consumption.city;
    expect(city(25)).toBeCloseTo(10);
    expect(city(25, 30)).toBeCloseTo(11); // 25 L predicted, so half of 20% more
    expect(city(25, 30, 22)).toBeCloseTo(9.9); // 27.5 L predicted, so half of 20% less
  });
});

describe('results that cannot be right', () => {
  /** City consumption after so many litres for so many km, starting from 8.4. */
  const city = (litres: number, ...km: number[]) =>
    estimate(
      history({
        fillUps: [fullAt(0), fullAt(9 * HOUR, litres)],
        trips: km.map((distanceKm, i) => cityTrip((i * 4 + 1) * HOUR, distanceKm)),
      }),
    ).consumption.city;

  it('teach nothing below 0.7 times the predicted use', () => {
    expect(city(14.7, 101, 149)).toBeCloseTo(5.88); // 0.7 times 21 L
    expect(city(14.6, 101, 149)).toBeCloseTo(8.4);
  });

  it('teach nothing above 1.4 times the predicted use', () => {
    expect(city(35.28, 300)).toBeCloseTo(11.76); // 1.4 times 25.2 L
    expect(city(35.4, 300)).toBeCloseTo(8.4);
  });

  it('start the next interval from the latest full fill-up, which can still adjust in full', () => {
    expect(estimate(cityTanks([35, 25])).consumption.city).toBeCloseTo(10); // 25 L over 250 km
    const joined = estimate(cityTanks([35, 12.4, 32.6]));
    expect(joined.consumption.city).toBeCloseTo(9); // 45 L over 500 km
  });
});

describe('the warning to check entries', () => {
  it('gives the consumption measured over all km in this car', () => {
    const { warnings } = estimate(
      history({
        fillUps: [fullAt(0), fullAt(10 * HOUR, 36)],
        trips: [cityTrip(HOUR, 200), trip({ startedAt: 4 * HOUR, notMyCar: true })],
        odometerReadings: [
          { time: 0, km: 1000 },
          { time: 10 * HOUR, km: 1300 },
        ],
      }),
    );
    // 36 L over 300 km, where 25.2 L was predicted.
    expect(warnings).toEqual([
      { kind: 'checkEntries', measuredConsumption: expect.closeTo(12) },
    ]);
  });

  it('gives no consumption when no km were recorded', () => {
    const { consumption, warnings } = estimate(history({ fillUps: [fullAt(0), fullAt(HOUR, 12.5)] }));
    expect(warnings).toEqual([{ kind: 'checkEntries', measuredConsumption: null }]);
    expect(consumption.city).toBeCloseTo(8.4);
  });

  it('disappears once the next interval is fine', () => {
    expect(estimate(cityTanks([35])).warnings).toEqual([
      { kind: 'checkEntries', measuredConsumption: expect.closeTo(14) },
    ]);
    expect(estimate(cityTanks([35, 25])).warnings).toEqual([]);
  });

  it('stays while the next interval is still too small', () => {
    expect(estimate(cityTanks([35, 12.4])).warnings).toEqual([
      { kind: 'checkEntries', measuredConsumption: expect.closeTo(14) },
    ]);
    expect(estimate(cityTanks([35, 12.4, 32.6])).warnings).toEqual([]);
  });

  it('can come together with the warning about another car', () => {
    const odometerReadings = [
      { time: 0, km: 1000 },
      { time: 9 * HOUR, km: 1100 },
    ];
    expect(estimate(cityTanks([35], { odometerReadings })).warnings).toEqual([
      { kind: 'otherCar' },
      { kind: 'checkEntries', measuredConsumption: expect.closeTo(14) },
    ]);
  });
});

describe('doubt after learning', () => {
  /** The fuel left 100 km in the city after those full fill-ups. */
  const after = (...litres: number[]) => {
    const learned = cityTanks(litres);
    const last = cityTrip((litres.length * 4 + 1) * HOUR, 100);
    return estimate({ ...learned, trips: [...learned.trips, last] }).fuel;
  };

  it('is 10% after one learned interval', () => {
    const fuel = after(25); // 10 L/100 km
    expect(fuel?.lowest).toBeCloseTo(38); // 40 L, less 1 L and 10% of 10 L
    expect(fuel?.highest).toBeCloseTo(42);
    expect(fuel?.span.lowest).toBeCloseTo(345.45); // 38 L at 11 L/100 km
    expect(fuel?.span.highest).toBeCloseTo(466.67); // 42 L at 9 L/100 km
  });

  it('is 7% after two learned intervals or more', () => {
    const fuel = after(25, 30); // 11 L/100 km
    expect(fuel?.lowest).toBeCloseTo(37.23); // 39 L, less 1 L and 7% of 11 L
    expect(fuel?.highest).toBeCloseTo(40.77);
    expect(fuel?.span.lowest).toBeCloseTo(316.31); // 37.23 L at 11.77 L/100 km
    expect(fuel?.span.highest).toBeCloseTo(398.53); // 40.77 L at 10.23 L/100 km
    expect(after(25, 30, 22)?.lowest).toBeCloseTo(38.407); // 40.1 L, less 1 L and 7% of 9.9 L
  });

  it('is not reduced by an interval that taught nothing', () => {
    expect(after(35)?.lowest).toBeCloseTo(38.92); // 41.6 L, less 1 L and 20% of 8.4 L
    expect(after(25, 40)?.lowest).toBeCloseTo(38); // 40 L, less 1 L and 10% of 10 L
  });
});

describe('fuel use in a learning interval', () => {

  it('includes every litre of partial fill-ups, also when the tank could not hold them', () => {
    const { consumption } = estimate(
      history({
        fillUps: [fullAt(0), partial(HOUR, 10), fullAt(4 * HOUR, 20)],
        trips: [cityTrip(HOUR, 300)],
      }),
    );
    expect(consumption.city).toBeCloseTo(10); // 30 L over 300 km
  });

  it('includes a partial fill-up at the same moment as the full one, however they are listed', () => {
    const city = (...atFourHours: FuelHistory['fillUps']) =>
      estimate(history({ fillUps: [fullAt(0), ...atFourHours], trips: [cityTrip(HOUR, 250)] }))
        .consumption.city;
    const [part, full] = [partial(4 * HOUR, 10), fullAt(4 * HOUR, 15)];
    expect(city(part, full)).toBeCloseTo(10); // 25 L over 250 km
    expect(city(full, part)).toBeCloseTo(10);
  });

  it('starts at the first full fill-up, not at an earlier level reading', () => {
    const { consumption } = estimate(
      history({
        levelReadings: [{ time: 0, level: 0.5 }],
        fillUps: [partial(HOUR, 20), fullAt(4 * HOUR), fullAt(8 * HOUR, 18)],
        trips: [cityTrip(HOUR, 100), cityTrip(5 * HOUR, 200)],
      }),
    );
    expect(consumption.city).toBeCloseTo(9); // 18 L over 200 km
  });

  it('is compared with a distance that includes missing km', () => {
    const { consumption } = estimate(
      history({
        fillUps: [fullAt(0), fullAt(10 * HOUR, 27)],
        trips: [cityTrip(HOUR, 200)],
        odometerReadings: [
          { time: 0, km: 1000 },
          { time: 10 * HOUR, km: 1300 },
        ],
      }),
    );
    expect(consumption.city).toBeCloseTo(9); // 27 L over 300 km
  });

  it('is not interrupted by a level reading', () => {
    const { consumption, fuel } = estimate(
      history({
        fillUps: [fullAt(0), fullAt(8 * HOUR, 27)],
        trips: [cityTrip(HOUR, 200), cityTrip(5 * HOUR, 100)],
        levelReadings: [{ time: 4 * HOUR, level: 0.3 }],
      }),
    );
    expect(consumption.city).toBeCloseTo(9); // 27 L over 300 km
    expect(fuel?.litres).toBeCloseTo(50);
  });

  it('leaves out trips in another car', () => {
    const { consumption } = estimate(
      history({
        fillUps: [fullAt(0), fullAt(8 * HOUR, 18)],
        trips: [cityTrip(HOUR, 200), trip({ startedAt: 4 * HOUR, notMyCar: true })],
      }),
    );
    expect(consumption.city).toBeCloseTo(9); // 18 L over 200 km
  });
});

describe('changed car settings', () => {
  const withCar = (tankLitres: number, averageConsumption: number) =>
    estimate(cityTanks([25], { car: { tankLitres, averageConsumption } }));

  it('recalculate what was learned', () => {
    expect(withCar(50, 7).consumption.city).toBeCloseTo(10);
    expect(withCar(110, 7).consumption.city).toBeCloseTo(8.4); // 25 L is below 25% of the tank
    const lowAverage = withCar(50, 5);
    expect(lowAverage.consumption.city).toBeCloseTo(6); // 15 L predicted, so 25 L can't be right
    expect(lowAverage.warnings).toEqual([
      { kind: 'checkEntries', measuredConsumption: expect.closeTo(10) },
    ]);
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
    const later = partial(9 * HOUR, 10);
    expect(estimate(history({ levelReadings, fillUps: [fullAt(0), later] })).lastCorrection).toEqual(
      { time: HOUR, kind: 'levelReading' },
    );
    expect(
      estimate(history({ levelReadings, fillUps: [fullAt(2 * HOUR), later] })).lastCorrection,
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
