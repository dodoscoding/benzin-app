import type { LevelReading } from 'fuel-engine';
import type { CarFuel } from './http';

/**
 * Personal use with the driver's own keys. Set to false before an App Store release unless BMW and
 * Volvo have allowed this use in writing (docs/car-accounts.md).
 */
export const CAR_ACCOUNTS = true;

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
  const reading = {
    time: Math.min(time, now),
    level: Math.min(1, litres / tankLitres),
  };
  return saved.some((other) => other.time === reading.time) ? null : reading;
}
