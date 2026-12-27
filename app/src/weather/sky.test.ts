import { expect, it } from 'vitest';
import { readSky, sceneAt, sceneChanges, weatherAt, type Sky } from './sky';

const HOUR = 3_600_000;
const at = (hour: number, minute = 0) => new Date(2026, 11, 27, hour, minute).getTime();
/** One day from midnight, with sunrise at 8:00 and sunset at 18:00. */
const day = (code: number, codes = Array.from({ length: 49 }, () => code)): Sky => ({
  at: at(0),
  from: at(0),
  codes,
  sun: [
    [at(8), at(18)],
    [at(32), at(42)],
  ],
});

it.each([
  [0, 'sunny'],
  [2, 'sunny'],
  [3, 'cloudy'],
  [45, 'fog'],
  [53, 'rain'],
  [66, 'rain'],
  [75, 'snow'],
  [80, 'rain'],
  [86, 'snow'],
  [95, 'rain'],
])('shows for the weather code %i at noon: %s', (code, scene) => {
  expect(sceneAt(day(code), at(12))).toBe(scene);
});

it.each([
  [7, 29, 'night'],
  [7, 30, 'sunrise'],
  [8, 59, 'sunrise'],
  [9, 0, 'sunny'],
  [17, 0, 'sunset'],
  [18, 30, 'night'],
])('follows the sun in clear weather: %i:%i', (hour, minute, scene) => {
  expect(sceneAt(day(0), at(hour, minute))).toBe(scene);
});

it('shows rain and snow at night, and no stars behind clouds or fog', () => {
  expect(sceneAt(day(61), at(22))).toBe('rain');
  expect(sceneAt(day(73), at(22))).toBe('snow');
  expect(sceneAt(day(3), at(22))).toBe('overcast');
  expect(sceneAt(day(45), at(22))).toBe('overcast');
  expect(sceneAt(day(3), at(8))).toBe('cloudy');
});

it('takes rain from the end of the hour in which it falls', () => {
  const codes = Array.from({ length: 24 }, (_, i) => (i === 13 ? 61 : 0));
  expect(weatherAt(day(0, codes), at(11, 59))).toBe('clear');
  expect(weatherAt(day(0, codes), at(12))).toBe('rain');
  expect(weatherAt(day(0, codes), at(12, 59))).toBe('rain');
  expect(weatherAt(day(0, codes), at(13))).toBe('clear');
});

it('follows only the time of day without a forecast, or past its end', () => {
  for (const sky of [null, day(61, [61, 61])]) {
    expect(weatherAt(sky, at(12))).toBeUndefined();
    expect(sceneAt(sky, at(12))).toBe('sunny');
    expect(sceneAt(sky, at(1, 30))).toBe('night');
  }
  // The usual sun: a long day in June, a short one in December.
  expect(sceneAt(null, new Date(2026, 5, 21, 18, 30).getTime())).toBe('sunny');
  expect(sceneAt(null, new Date(2026, 11, 21, 18, 30).getTime())).toBe('night');
});

it('lists the coming changes, each once', () => {
  const codes = Array.from({ length: 49 }, (_, i) => (i > 12 && i <= 15 ? 61 : 0));
  const changes = sceneChanges(day(0, codes), at(10));
  expect(changes.slice(0, 5)).toEqual([
    { at: at(12), scene: 'rain' },
    { at: at(15), scene: 'sunny' },
    { at: at(17), scene: 'sunset' },
    { at: at(18, 30), scene: 'night' },
    { at: at(31, 30), scene: 'sunrise' },
  ]);
  expect(sceneChanges(day(0, codes), at(10), 2)).toHaveLength(2);
  expect(changes.every((change) => change.at > at(10) && change.at <= at(58))).toBe(true);
});

it('counts rain that the best model misses when two others see it', () => {
  const s = at(0) / 1000;
  const read = (best: number | null, ...others: (number | null)[]) =>
    readSky(
      {
        hourly: {
          time: [s],
          weather_code_ecmwf_ifs025: [others[0]],
          weather_code_gfs_seamless: [others[1]],
          weather_code_ukmo_seamless: [others[2]],
          weather_code_best_match: [best],
        },
        daily: { sunrise_best_match: [s + 8 * 3600], sunset_best_match: [s + 18 * 3600] },
      },
      5,
    )?.codes;
  expect(read(3, 51, 53, 2)).toEqual([51]);
  expect(read(3, 51, 2, 2)).toEqual([3]);
  expect(read(61, 0, 0, 0)).toEqual([61]);
  expect(read(3, 71, 73, 61)).toEqual([71]);
  expect(read(3, 71, 61, null)).toEqual([61]);
  expect(read(null, 2, null, null)).toEqual([2]);
  expect(read(null, null, null, null)).toEqual([]);
});

it('reads Open-Meteo’s answer and refuses anything else', () => {
  const s = at(0) / 1000;
  const answer = {
    hourly: { time: [s, s + 3600], weather_code: [0, 3] },
    daily: { sunrise: [s + 8 * 3600], sunset: [s + 18 * 3600] },
  };
  expect(readSky(answer, 5)).toEqual({
    at: 5,
    from: at(0),
    codes: [0, 3],
    sun: [[at(0) + 8 * HOUR, at(0) + 18 * HOUR]],
  });
  for (const wrong of [null, {}, { ...answer, daily: {} }, { ...answer, hourly: { time: [] } }])
    expect(readSky(wrong, 5)).toBeNull();
});
