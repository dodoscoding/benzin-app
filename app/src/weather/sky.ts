import type { Road } from '../screens/scenes';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The forecast that the scene follows. It holds no place. */
export type Sky = {
  /** When it was fetched. */
  at: number;
  /** The time of the first of the hourly weather codes (WMO), on which the models agreed. */
  from: number;
  codes: number[];
  /** Sunrise and sunset of each day. */
  sun: [number, number][];
};

const isSnow = (code: number) => (code >= 71 && code <= 77) || code === 85 || code === 86;
const isWet = (code: number) => code >= 51;

type Column = (number | null)[];
/** The columns of a variable, one for each weather model, with the best one first. */
function columns(table: unknown, name: string): Column[] {
  const found = Object.entries(table ?? {}).filter(
    (entry): entry is [string, Column] =>
      (entry[0] === name || entry[0].startsWith(name + '_')) &&
      Array.isArray(entry[1]) &&
      entry[1].every((item) => item === null || typeof item === 'number'),
  );
  const rank = ([key]: [string, Column]) => (key.endsWith('best_match') ? 0 : 1);
  return found.sort((a, b) => rank(a) - rank(b)).map(([, column]) => column);
}

/**
 * One code from those of several models. A single model often misses light rain, so it also counts
 * when two of the others see it.
 */
function agreed(codes: number[]): number | undefined {
  const [best] = codes;
  const wet = codes.filter(isWet);
  if (best === undefined || isWet(best) || wet.length < 2) return best;
  const snow = wet.filter(isSnow).length * 2 > wet.length;
  return wet.find((code) => isSnow(code) === snow);
}

/** Reads Open-Meteo's answer, whose times are in seconds. Null if it isn't as expected. */
export function readSky(answer: unknown, now: number): Sky | null {
  const { hourly, daily } = (answer ?? {}) as Record<string, unknown>;
  const [times] = columns(hourly, 'time');
  const models = columns(hourly, 'weather_code');
  const [rise] = columns(daily, 'sunrise');
  const [set] = columns(daily, 'sunset');
  if (!times?.[0] || !models.length || !rise || !set) return null;
  const codes: number[] = [];
  for (let i = 0; i < times.length; i++) {
    const code = agreed(models.map((model) => model[i]).filter((item) => typeof item === 'number'));
    if (code === undefined) break;
    codes.push(code);
  }
  return {
    at: now,
    from: times[0] * 1000,
    codes,
    sun: rise.map((time, i): [number, number] => [(time ?? 0) * 1000, (set[i] ?? 0) * 1000]),
  };
}

/** The weather at a time, or nothing where the forecast doesn't reach. */
export function weatherAt(sky: Sky | null, time: number): 'clear' | Road | undefined {
  // Rain and snow stand at the end of the hour in which they fall.
  const code = sky?.codes[Math.floor((time - sky.from) / HOUR) + 1];
  if (!sky || time < sky.from || code === undefined) return undefined;
  if (code <= 2) return 'clear';
  if (code === 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if (isSnow(code)) return 'snow';
  return isWet(code) ? 'rain' : 'clear';
}

/** Sunrise and sunset in the middle of Turkey, near enough while no forecast says better. */
function usualSun(time: number): [number, number] {
  const day = new Date(time);
  const noon = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 12, 45).getTime();
  const ofYear = (noon - new Date(day.getFullYear(), 0, 1).getTime()) / DAY;
  const half = (6 + 1.4 * Math.sin((2 * Math.PI * (ofYear - 80)) / 365)) * HOUR;
  return [noon - half, noon + half];
}

const sunAt = (sky: Sky | null, time: number) =>
  sky?.sun.find(([rise, set]) => rise < set && Math.abs((rise + set) / 2 - time) <= DAY / 2) ??
  usualSun(time);

/** The times of day, each by when it starts. */
const partsOf = ([rise, set]: [number, number]) => [
  { at: rise - 30 * MINUTE, light: 'sunrise' as const },
  { at: rise + 60 * MINUTE, light: 'sunny' as const },
  { at: set - 60 * MINUTE, light: 'sunset' as const },
  { at: set + 30 * MINUTE, light: 'night' as const },
];

/** The scene that fits the weather and the time of day. */
export function sceneAt(sky: Sky | null, time: number): Road {
  const light =
    partsOf(sunAt(sky, time)).findLast(({ at }) => time >= at)?.light ?? ('night' as const);
  const weather = weatherAt(sky, time) ?? 'clear';
  if (weather === 'rain' || weather === 'snow') return weather;
  if (weather === 'clear') return light;
  // Clouds and fog are drawn by day. At night they hide the stars.
  return light === 'night' ? 'overcast' : weather;
}

/** The next changes of the scene over two days, a few at most. */
export function sceneChanges(
  sky: Sky | null,
  now: number,
  most = 8,
): { at: number; scene: Road }[] {
  const end = now + 2 * DAY;
  const start = Math.ceil(now / HOUR) * HOUR;
  const hours = Array.from({ length: 48 }, (_, i) => start + i * HOUR);
  const parts = [0, 1, 2].flatMap((days) =>
    partsOf(sunAt(sky, now + days * DAY)).map(({ at }) => at),
  );
  const changes: { at: number; scene: Road }[] = [];
  let last = sceneAt(sky, now);
  for (const at of [...hours, ...parts].sort((a, b) => a - b)) {
    if (at <= now || at > end) continue;
    const scene = sceneAt(sky, at);
    if (scene === last) continue;
    changes.push({ at, scene });
    last = scene;
    if (changes.length === most) break;
  }
  return changes;
}
