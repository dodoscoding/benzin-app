import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  readPressure,
  readPressures,
  showPressure,
  tyreAdvice,
  upgradeTyres,
  weatherAdvice,
  wheelStates,
  type Day,
  type Measurement,
} from './advice';
import { forecast } from './forecast';

const NOW = Date.parse('2026-12-25T10:00:00Z');
const DAY = 86_400_000;
const MILD: Day = { min: 10, max: 20, rain: 0, snow: 0, gusts: 20 };

describe('tyres', () => {
  const label = { front: 2.3, rear: 2.1, unit: 'bar' as const };
  const target = { ...label, estimated: false };
  const measured: Measurement = {
    frontLeft: 2.3,
    frontRight: 2.4,
    rearLeft: 1.8,
    rearRight: 2.1,
    unit: 'bar',
    temperature: 22,
    time: NOW - DAY,
  };

  it('reads bar, psi and kPa, and refuses what could be none of them', () => {
    expect(readPressure('2,3')).toEqual({ bar: 2.3, unit: 'bar' });
    expect(readPressure('33')!.bar).toBeCloseTo(2.28, 2);
    expect(readPressure('305')!.unit).toBe('kPa');
    expect(readPressure('305')!.bar).toBeCloseTo(3.05);
    for (const text of ['', '0', '10', '90', '600', 'abc']) expect(readPressure(text)).toBeNull();
    expect(showPressure(3.05, 'kPa')).toBe('305 kPa');
  });

  it('takes several pressures only when all are there, in one unit', () => {
    expect(readPressures({ front: '2,3', rear: '2,1' })).toEqual({
      bars: { front: 2.3, rear: 2.1 },
      unit: 'bar',
    });
    expect(readPressures({ front: '2,3', rear: '' })).toBeNull();
    expect(readPressures({ front: '2,3', rear: '33' })).toBeNull();
  });

  it('asks for the car’s own value before judging', () => {
    expect(wheelStates(measured, null)).toBeNull();
    const advice = tyreAdvice(measured, null, 20, NOW);
    expect(advice.alert).toBe(false);
    expect(advice.notes[0]).toMatch(/etiketteki basıncı gir/);
  });

  it('compares each wheel with its axle’s label', () => {
    expect(wheelStates(measured, target)).toEqual({
      frontLeft: 'ok',
      frontRight: 'ok',
      rearLeft: 'low',
      rearRight: 'ok',
    });
    expect(tyreAdvice(measured, target, 22, NOW)).toMatchObject({
      title: 'Sol arka lastiğin havası eksik',
      alert: true,
    });
  });

  it('is less strict with an estimate, and sends to the label first', () => {
    const estimate = { front: 2.3, rear: 2.0, estimated: true };
    expect(tyreAdvice(measured, estimate, 22, NOW)).toMatchObject({ alert: false });
    const flat = tyreAdvice({ ...measured, rearLeft: 1.7 }, estimate, 22, NOW);
    expect(flat.title).toBe('Sol arka lastiğin havası eksik görünüyor');
    expect(flat.notes[0]).toMatch(/etikete bak/);
  });

  it('names several wheels, also when some have too much', () => {
    const uneven = { ...measured, frontLeft: 1.9, frontRight: 2.9 };
    const { title, notes } = tyreAdvice(uneven, target, 22, NOW);
    expect(title).toBe('Sol ön ve sol arka lastiğin havası eksik');
    expect(notes).toContain('Sağ ön lastiğin havası fazla.');
  });

  it('keeps the target and estimates the loss when it has cooled', () => {
    const fine = { ...measured, rearLeft: 2.1 };
    const { title, notes } = tyreAdvice(fine, target, 8, NOW);
    expect(title).toMatch(/uygun/);
    expect(notes.at(-1)).toMatch(/14° soğudu, basınç yaklaşık 0,2 bar düşmüş/);
  });

  it('asks again after a month', () => {
    const old = { ...measured, temperature: null, time: NOW - 31 * DAY };
    expect(tyreAdvice(old, target, 5, NOW).notes.at(-1)).toMatch(/31 gün/);
  });

  it('gives both wheels the value of a measurement saved per axle', () => {
    expect(
      upgradeTyres({ label, measured: { front: 2.3, rear: 2.1, temperature: 5, time: NOW } }),
    ).toEqual({
      label,
      measured: {
        frontLeft: 2.3,
        frontRight: 2.3,
        rearLeft: 2.1,
        rearRight: 2.1,
        unit: 'bar',
        temperature: 5,
        time: NOW,
      },
    });
    expect(upgradeTyres({ label, measured })).toEqual({ label, measured });
    expect(upgradeTyres({})).toEqual({});
  });
});

it('warns only about what is coming', () => {
  expect(weatherAdvice([MILD])).toEqual([]);
  expect(weatherAdvice([MILD, { ...MILD, min: 1, snow: 2 }])).toHaveLength(2);
});

describe('forecast', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('sends only a coarse position', async () => {
    const send = vi.fn(async (_url: string) =>
      Response.json({
        current: { temperature_2m: 14 },
        daily: {
          temperature_2m_min: [9],
          temperature_2m_max: [18],
          precipitation_sum: [6],
          snowfall_sum: [0],
          wind_gusts_10m_max: [30],
        },
      }),
    );
    vi.stubGlobal('fetch', send);
    const result = await forecast(35.123456, 33.987654);
    expect(send.mock.calls[0]![0]).toContain('latitude=35.1&longitude=34.0');
    expect(result.days).toEqual([{ min: 9, max: 18, rain: 6, snow: 0, gusts: 30 }]);
  });
});
