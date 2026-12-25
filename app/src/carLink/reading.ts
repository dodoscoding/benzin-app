import type { LevelReading } from 'fuel-engine';
import type { CarFuel } from './http';

/**
 * The car's value as a level reading, at the time the car reported it. Null when that report is
 * already saved.
 */
export function levelFrom(
  { litres, time }: CarFuel,
  tankLitres: number,
  saved: readonly LevelReading[],
  now: number,
): LevelReading | null {
  const reading = { time: Math.min(time, now), level: Math.min(1, litres / tankLitres) };
  return saved.some((other) => other.time === reading.time) ? null : reading;
}
