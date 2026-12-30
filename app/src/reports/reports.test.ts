import { describe, expect, it } from 'vitest';
import {
  bearing,
  inCyprus,
  isStanding,
  Passing,
  reportsFrom,
  sameReport,
  type Report,
} from './reports';

const NOW = 1_800_000_000_000;
const MINUTE = 60_000;
const report = (values: Partial<Report> = {}): Report => ({
  id: 'one',
  kind: 'check',
  latitude: 35.2,
  longitude: 33.3,
  at: NOW,
  yes: 0,
  no: 0,
  ...values,
});

it('ends a checkpoint after two hours, a speed check after one, and either after two who say so', () => {
  const after = (minutes: number, values: Partial<Report>) =>
    isStanding(report(values), NOW + minutes * MINUTE);
  expect([after(119, {}), after(121, {})]).toEqual([true, false]);
  expect([after(59, { kind: 'speed' }), after(61, { kind: 'speed' })]).toEqual([true, false]);
  expect([after(1, { no: 1 }), after(1, { no: 2 })]).toEqual([true, false]);
});

it('takes marks only on Cyprus', () => {
  expect(inCyprus({ latitude: 35.33, longitude: 33.32 })).toBe(true);
  expect(inCyprus({ latitude: 36.08, longitude: 32.83 })).toBe(false); // Anamur, the nearest of Turkey
  expect(inCyprus({ latitude: 37.98, longitude: 23.73 })).toBe(false);
});

it('drops whatever isn’t a report', () => {
  const good = { kind: 'speed', lat: 35, lon: 33, at: NOW, yes: 2, no: 0 };
  const answer = {
    good,
    kind: { ...good, kind: 'tram' },
    place: { ...good, lat: '35' },
    later: { ...good, at: NOW + 60 * MINUTE },
    nothing: null,
  };
  expect(reportsFrom(answer, NOW)).toEqual([
    { id: 'good', kind: 'speed', latitude: 35, longitude: 33, at: NOW, yes: 2, no: 0 },
  ]);
  expect(reportsFrom(null, NOW)).toEqual([]);
});

it('knows one that is marked already', () => {
  const near = { latitude: 35.202, longitude: 33.3 };
  expect(sameReport([report()], 'check', near)?.id).toBe('one');
  expect(sameReport([report()], 'speed', near)).toBeUndefined();
  expect(sameReport([report()], 'check', { ...near, latitude: 35.204 })).toBeUndefined();
});

it('tells directions from north, clockwise', () => {
  const from = { latitude: 35, longitude: 33 };
  expect(bearing(from, { latitude: 35.1, longitude: 33 })).toBeCloseTo(0);
  expect(bearing(from, { latitude: 35, longitude: 33.1 })).toBeCloseTo(90);
  expect(bearing(from, { latitude: 35, longitude: 32.9 })).toBeCloseTo(270);
});

describe('a car on its way', () => {
  /** Along the road north, by thousandths of a degree: 111 m each. The report is at 0. */
  const drive = (from: number, to: number, { speed = 15, accuracy = 5 } = {}) => {
    const step = from < to ? 1 : -1;
    return Array.from({ length: Math.abs(to - from) + 1 }, (_, i) => ({
      id: '',
      latitude: 35.2 + (from + i * step) / 1000,
      longitude: 33.3,
      speed,
      accuracy,
    }));
  };
  function follow(points: ReturnType<typeof drive>, passing = new Passing(), reports = [report()]) {
    let time = NOW;
    return points.flatMap((point) => {
      const { ahead, passed } = passing.move({ ...point, time: (time += 5000) }, reports);
      const at = Math.round((point.latitude - 35.2) * 1000);
      return [ahead && `ahead ${at}`, passed && `passed ${at}`].filter(Boolean);
    });
  }

  it('is warned once within a kilometre, and asked once after it', () => {
    expect(follow(drive(-20, 20))).toEqual(['ahead -8', 'passed 3']);
  });

  it('is warned earlier when it is fast', () => {
    expect(follow(drive(-20, 0, { speed: 28 }))).toEqual(['ahead -13']);
  });

  it('isn’t warned of what is behind it or beside its road, nor asked about it', () => {
    expect(follow(drive(4, 20))).toEqual([]);
    expect(follow(drive(-20, 20), new Passing(), [report({ longitude: 33.309 })])).toEqual([]);
  });

  it('isn’t warned while it stands, or by a position that is off', () => {
    expect(follow(drive(-5, -2, { speed: 1 }))).toEqual([]);
    expect(follow(drive(-20, 20, { accuracy: 300 }))).toEqual([]);
  });

  it('hears nothing of what the driver marked or answered', () => {
    const passing = new Passing();
    passing.know('one');
    expect(follow(drive(-20, 20), passing)).toEqual([]);
  });
});
