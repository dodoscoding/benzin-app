import { afterEach, describe, expect, it, vi } from 'vitest';
import { tyreAdvice, weatherAdvice, type Day } from './advice';
import { forecast } from './forecast';

const NOW = Date.parse('2026-12-25T10:00:00Z');
const DAY = 86_400_000;
const MILD: Day = { min: 10, max: 20, rain: 0, snow: 0, gusts: 20 };

describe('tyreAdvice', () => {
  it('asks for a first check', () => {
    expect(tyreAdvice(null, null, NOW)).toMatch(/Lastiklere baktım/);
  });

  it('estimates the loss when it has cooled', () => {
    const check = { time: NOW - DAY, temperature: 22 };
    expect(tyreAdvice(check, 11, NOW)).toMatch(/11° soğudu.*0,1 bar/);
    expect(tyreAdvice(check, 18, NOW)).toBeNull();
  });

  it('asks again after a month, also without a temperature', () => {
    expect(tyreAdvice({ time: NOW - 31 * DAY, temperature: null }, 5, NOW)).toMatch(/31 gündür/);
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
