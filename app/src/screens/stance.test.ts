import { describe, expect, it } from 'vitest';
import catalog from '../garage/catalog.json';
import { readStance } from '../garage/garage';
import { bundledPhoto } from '../garage/references';
import { isMirrored, stanceFrom, usualStance } from './stance';

describe('Stance', () => {
  const photos = catalog.filter((car) => car.png === 'bundle:' + car.id);
  it('finds the wheels in the bundled photos, near the usual place', async () => {
    const found = await Promise.all(
      photos.map(async (car) => [car.id, readStance(await bundledPhoto(car.id))] as const),
    );
    const missed = found.filter(([, stance]) => !stance).map(([id]) => id);
    expect(missed.length).toBeLessThanOrEqual(2);
    for (const [, stance] of found) {
      if (!stance) continue;
      expect(Math.abs(stance.near.x - usualStance.near.x)).toBeLessThan(0.12);
      expect(Math.abs(stance.near.y - usualStance.near.y)).toBeLessThan(0.08);
    }
    expect(found.flatMap(([id, stance]) => (stance && isMirrored(stance) ? [id] : []))).toEqual([
      'byd-seagull-2025',
    ]);
  }, 30_000);
  it('gives up on a picture without wheels', () => {
    expect(stanceFrom(Array(100).fill(-1), 100, 80)).toBeUndefined();
    expect(stanceFrom(Array(100).fill(50), 100, 80)).toBeUndefined();
  });
});
