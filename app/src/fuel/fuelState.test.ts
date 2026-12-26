import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fuelState } from './fuelState';
import { memorySource, type CarHistory, type RecordedTrip } from './historySource';
import { sampleHistory, type Sample } from './sampleHistory';

const HOUR = 3_600_000;

/** 200 km on the highway in two hours, which is 11.9 L before learning. */
const trip = (id: number, startedAt: number): RecordedTrip => ({
  id,
  startedAt,
  endedAt: startedAt + 2 * HOUR,
  distanceKm: 200,
  averageMovingKmh: 100,
  notMyCar: false,
});

/** A 50 L car with an entered average of 7, filled up at 0 and then driven 200 km. */
const history = (entries: Partial<CarHistory> = {}): CarHistory => ({
  car: { name: 'C 200', bodyType: 'sedan', tankLitres: 50, averageConsumption: 7 },
  trips: [trip(1, HOUR)],
  fillUps: [{ time: 0, litres: 30, full: true }],
  odometerReadings: [{ time: 0, km: 1000 }],
  levelReadings: [],
  ...entries,
});

const litres = (source: { read: () => CarHistory }) =>
  fuelState(source.read()).estimate.fuel?.litres;

describe('what the screens show', () => {
  it('is the estimate of the history', () => {
    const { estimate, trips, updatedAt } = fuelState(history());
    expect(estimate.fuel).toMatchObject({ rangeKm: 640, lowFuel: false });
    expect(estimate.fuel?.litres).toBeCloseTo(38.1);
    expect(trips).toEqual([
      {
        id: 1,
        startedAt: HOUR,
        endedAt: 3 * HOUR,
        distanceKm: 200,
        averageMovingKmh: 100,
        excluded: false,
        fuelLitres: expect.closeTo(11.9),
      },
    ]);
    expect(updatedAt).toBe(3 * HOUR);
  });

  it('is calculated once for a history, and again after a change', () => {
    const source = memorySource(history());
    const before = fuelState(source.read());
    expect(fuelState(source.read())).toBe(before);
    source.addFillUp({ time: 4 * HOUR, litres: 5, full: false });
    expect(fuelState(source.read())).not.toBe(before);
  });

  it('gives trips the fuel use that was learned', () => {
    // 14 L pumped where 11.9 L was predicted, all on the highway.
    const fillUps = [...history().fillUps, { time: 4 * HOUR, litres: 14, full: true }];
    expect(fuelState(history({ fillUps })).trips[0].fuelLitres).toBeCloseTo(14);
  });

  it('is unknown before the level is known, and stays so after a partial fill-up', () => {
    const source = memorySource(sampleHistory('new'));
    expect(fuelState(source.read())).toMatchObject({
      estimate: { fuel: null, lastCorrection: null, warnings: [] },
      trips: [],
      updatedAt: null,
    });
    source.addFillUp({ time: HOUR, litres: 20, full: false });
    expect(fuelState(source.read()).estimate.fuel).toBeNull();
    source.addFillUp({ time: 2 * HOUR, litres: 20, full: true });
    expect(litres(source)).toBeCloseTo(50);
  });
});

describe('a change to the history recalculates', () => {
  it('after a partial and a full fill-up', () => {
    const source = memorySource(history());
    source.addFillUp({ time: 4 * HOUR, litres: 5, full: false });
    expect(litres(source)).toBeCloseTo(43.1);
    source.addFillUp({ time: 5 * HOUR, litres: 7, full: true });
    expect(litres(source)).toBeCloseTo(50);
    expect(fuelState(source.read()).updatedAt).toBe(5 * HOUR);
  });

  it('after a fill-up entered late, which counts from its own time', () => {
    const source = memorySource(history());
    source.addFillUp({ time: 2 * HOUR, litres: 6, full: true }); // halfway through the trip
    expect(litres(source)).toBeCloseTo(44.05);
  });

  it('after an odometer reading, by the km that no trip recorded', () => {
    const source = memorySource(history());
    source.addOdometerReading({ time: 10 * HOUR, km: 1300 });
    expect(litres(source)).toBeCloseTo(32.15);
    expect(fuelState(source.read()).estimate.lastCorrection).toEqual({
      time: 10 * HOUR,
      kind: 'odometerReading',
    });
  });

  it('after marking a trip as not my car, and after undoing it', () => {
    const source = memorySource(history({ trips: [trip(1, HOUR), trip(2, 4 * HOUR)] }));
    expect(litres(source)).toBeCloseTo(26.2);
    source.setNotMyCar(2, true);
    expect(litres(source)).toBeCloseTo(38.1);
    const { trips, updatedAt } = fuelState(source.read());
    expect(trips[1]).toMatchObject({ excluded: true, fuelLitres: 0 });
    expect(updatedAt).toBe(3 * HOUR);
    source.setNotMyCar(2, false);
    expect(litres(source)).toBeCloseTo(26.2);
  });

  it('so a trip marked as not my car clears the warning it caused', () => {
    const source = memorySource(history({ trips: [trip(1, HOUR), trip(2, 4 * HOUR)] }));
    source.addOdometerReading({ time: 10 * HOUR, km: 1200 });
    expect(fuelState(source.read()).estimate.warnings).toEqual([{ kind: 'otherCar' }]);
    source.setNotMyCar(2, true);
    expect(fuelState(source.read()).estimate.warnings).toEqual([]);
  });
});

describe('the memory source', () => {
  it('returns the same history until something changes', () => {
    const source = memorySource(history());
    const before = source.read();
    expect(source.read()).toBe(before);
    source.addFillUp({ time: HOUR, litres: 5, full: false });
    expect(source.read()).not.toBe(before);
    expect(before.fillUps).toHaveLength(1);
  });

  it('tells its listeners about every change until they stop', () => {
    const source = memorySource(history());
    const listener = vi.fn();
    const stop = source.subscribe(listener);
    source.addFillUp({ time: HOUR, litres: 5, full: false });
    source.addOdometerReading({ time: HOUR, km: 1100 });
    source.setNotMyCar(1, true);
    expect(listener).toHaveBeenCalledTimes(3);
    stop();
    source.setNotMyCar(1, false);
    expect(listener).toHaveBeenCalledTimes(3);
  });
});

// Today's sample trip ends at 08:46, so what a sample shows depends on the time.
describe.each([
  [0, 1],
  [8, 45],
  [12, 0],
])('the sample histories at %i:%i', (hour, minute) => {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(2026, 11, 23, hour, minute) });
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  const at = (sample: Sample) => fuelState(sampleHistory(sample)).estimate;

  it('add up, so they show no warning', () => {
    for (const sample of ['normal', 'low', 'full'] as const) {
      expect(at(sample).warnings).toEqual([]);
    }
  });

  it('are named after what they show', () => {
    expect(at('normal').fuel?.lowFuel).toBe(false);
    expect(at('low').fuel).toMatchObject({ lowFuel: true });
    expect(at('low').fuel?.litres).toBeGreaterThan(0);
    expect(at('full').fuel?.litres).toBe(50);
    expect(at('new').fuel).toBeNull();
  });
});
