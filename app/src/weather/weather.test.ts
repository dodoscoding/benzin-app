import { afterEach, describe, expect, it, vi } from 'vitest';
import { readPressure, tyreAdvice, weatherAdvice, type Day } from './advice';
import { forecast } from './forecast';

const NOW = Date.parse('2026-12-25T10:00:00Z');
const DAY = 86_400_000;
const MILD: Day = { min: 10, max: 20, rain: 0, snow: 0, gusts: 20 };

describe('tyres', () => {
  const label = { front: 2.3, rear: 2.1, unit: 'bar' as const };
  const measured = { front: 2.3, rear: 1.8, temperature: 22, time: NOW - DAY };

  it('reads bar and psi, and refuses what could be neither', () => {
    expect(readPressure('2,3')).toEqual({ bar: 2.3, unit: 'bar' });
    expect(readPressure('33')!.bar).toBeCloseTo(2.28, 2);
    for (const text of ['', '0', '10', '200', 'abc']) expect(readPressure(text)).toBeNull();
  });

  it('asks for the car’s own value before judging', () => {
    expect(tyreAdvice({ measured }, 20, NOW)[0]).toMatch(/etiket/);
  });

  it('compares each axle with the label', () => {
    const [front, rear] = tyreAdvice({ label, measured }, 22, NOW);
    expect(front).toMatch(/Uygun/);
    expect(rear).toMatch(/1,8 bar, olması gereken 2,1 bar\. Eksik/);
  });

  it('keeps the target and estimates the loss when it has cooled', () => {
    const lines = tyreAdvice({ label, measured }, 8, NOW);
    expect(lines[0]).toMatch(/tahminen 2,1 bar, olması gereken 2,3 bar/);
    expect(lines.at(-1)).toMatch(/14° soğudu/);
  });

  it('asks again after a month', () => {
    const old = { ...measured, temperature: null, time: NOW - 31 * DAY };
    expect(tyreAdvice({ label, measured: old }, 5, NOW).at(-1)).toMatch(/31 gün/);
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
