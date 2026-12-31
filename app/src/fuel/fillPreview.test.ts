import { describe, expect, it } from 'vitest';
import { fillPreview, litresAt } from './fillPreview';
import { fuelState } from './fuelState';
import { memorySource, type CarHistory, type RecordedTrip } from './historySource';

const HOUR = 3_600_000;

const trip = (distanceKm: number): RecordedTrip => ({
  id: 1,
  startedAt: HOUR,
  endedAt: 2 * HOUR,
  distanceKm,
  averageMovingKmh: 30,
  notMyCar: false,
});

/** A 50 L car with an entered average of 8, filled up at 0 and then driven in the city. */
const history = (distanceKm: number): CarHistory => ({
  car: { name: 'C 200', bodyType: 'sedan', tankLitres: 50, averageConsumption: 8 },
  trips: [trip(distanceKm)],
  fillUps: [{ time: 0, litres: 30, full: true }],
  odometerReadings: [],
  levelReadings: [],
});

/** What the screens show once the fill-up is saved. */
function saved(before: CarHistory, litres: number, full: boolean, time = 3 * HOUR) {
  const source = memorySource(before);
  source.addFillUp({ time, litres, full });
  return fuelState(source.read()).estimate.fuel!;
}

describe('the preview of a fill-up', () => {
  it('is the saved estimate with the tank nearly empty, not the rounded range scaled up', () => {
    // 49.42 L used, which leaves 0.58 L and a range of 10 km.
    const before = history(514.791667);
    expect(fuelState(before).estimate.fuel).toMatchObject({ rangeKm: 10 });
    const preview = fillPreview(before, { time: 3 * HOUR, litres: 20, full: false })!;
    expect(preview.rangeKm).toBe(210);
    expect(preview.litres).toBeCloseTo(20.58);
    expect(preview).toEqual({
      litres: saved(before, 20, false).litres,
      rangeKm: saved(before, 20, false).rangeKm,
    });
  });

  it('includes what a full fill-up teaches about consumption', () => {
    // 300 km predicted to use 28.8 L, but the pump says 33 L.
    const before = history(300);
    const preview = fillPreview(before, { time: 3 * HOUR, litres: 33, full: true })!;
    expect(preview).toEqual({ litres: 50, rangeKm: 450 });
    expect(saved(before, 33, true)).toMatchObject(preview);
  });

  it('counts the driving since an earlier time of the fill-up', () => {
    const before = history(300);
    const preview = fillPreview(before, { time: HOUR / 2, litres: 10, full: false })!;
    expect(preview).toMatchObject({ litres: expect.closeTo(21.2), rangeKm: 220 });
  });

  it('is unknown while the level is', () => {
    const before = { ...history(300), fillUps: [] };
    expect(fillPreview(before, { time: 3 * HOUR, litres: 20, full: false })).toBeNull();
  });
});

it('previews a level corrected for the purchase, also where none was known', () => {
  const before = { ...history(300), fillUps: [] };
  const fillUp = { time: 3 * HOUR, litres: 20, full: false };
  const preview = fillPreview(before, fillUp, 0.1)!;
  expect(preview).toMatchObject({ litres: 25, rangeKm: 260 });
  const source = memorySource(before);
  source.addFillUp(fillUp, 0.1);
  expect(fuelState(source.read()).estimate.fuel).toMatchObject(preview);
});

describe('the estimate at a moment', () => {
  // 30 L on a full tank at 0, then 300 km in the city, at 9.6 L/100 km, from hour 1 to hour 2.
  const later = {
    ...history(300),
    fillUps: [
      { time: 0, litres: 30, full: true },
      { time: 4 * HOUR, litres: 10, full: false },
    ],
    levelReadings: [{ time: 5 * HOUR, level: 0.1 }],
  };

  it('has neither later entries nor later trips', () => {
    expect(litresAt(later, HOUR)).toBe(50);
    expect(litresAt(later, 3 * HOUR)).toBeCloseTo(21.2);
  });

  it('counts a trip under way only that far', () => {
    expect(litresAt(later, 1.5 * HOUR)).toBeCloseTo(35.6);
  });

  it('is unknown before the level was', () => {
    expect(litresAt(later, 0)).toBeNull();
  });
});

describe('the estimate at a moment of a trip with a stop', () => {
  // 30 L on a full tank at 0, then from hour 1 to 5 a trip of 300 km in the city, standing from 2 to 4.
  const stopped: CarHistory = {
    ...history(300),
    trips: [{ ...trip(300), endedAt: 5 * HOUR, stops: [{ from: 2 * HOUR, until: 4 * HOUR }] }],
  };

  it('has all the driving before the stop done while standing', () => {
    expect(litresAt(stopped, 2.5 * HOUR)).toBeCloseTo(35.6); // 150 km
  });

  it('leaves the standing out after it', () => {
    expect(litresAt(stopped, 4.5 * HOUR)).toBeCloseTo(28.4); // 225 km
  });
});
