import type { Road } from '../screens/scenes';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** The forecast that the scene follows. It holds no place. */
export type Sky = {
  /** When it was fetched. */
  at: number;
  /** The time of the first of the hourly weather codes (WMO). */
  from: number;
  codes: number[];
  /** Sunrise and sunset of each day. */
  sun: [number, number][];
};

const numbers = (value: unknown): value is number[] =>
  Array.isArray(value) && value.every((item) => typeof item === 'number');

/** Reads Open-Meteo's answer, whose times are in seconds. Null if it isn't as expected. */
export function readSky(answer: unknown, now: number): Sky | null {
  const { hourly, daily } = (answer ?? {}) as Record<string, Record<string, unknown> | undefined>;
  const [times, codes] = [hourly?.time, hourly?.weather_code];
  const [rise, set] = [daily?.sunrise, daily?.sunset];
  if (!numbers(times) || !times.length || !numbers(codes) || !numbers(rise) || !numbers(set))
    return null;
  return {
    at: now,
    from: times[0]! * 1000,
    codes,
    sun: rise.map((time, i): [number, number] => [time * 1000, (set[i] ?? 0) * 1000]),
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
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  return code >= 51 ? 'rain' : 'clear';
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
  // Clouds and fog are drawn by day.
  return light === 'night' || weather === 'clear' ? light : weather;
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
