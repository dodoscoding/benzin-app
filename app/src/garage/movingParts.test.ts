import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { movingParts, partsOfWheels } from './movingParts';

const bundled = readdirSync(new URL('./references', import.meta.url)).map((file) =>
  file.replace('.json', ''),
);

describe('the moving parts of the bundled photos', () => {
  it('are there for every photo, inside the picture of 600 by 400', () => {
    expect(bundled.length).toBeGreaterThan(50);
    const inside = (x: number, y: number) => x >= 0 && x <= 600 && y >= 0 && y <= 400;
    for (const id of bundled) {
      const parts = movingParts(id);
      expect(parts, id).toBeDefined();
      for (const [x, y, radius, stretch] of parts!.wheels) {
        expect(inside(x - radius, y - radius) && inside(x + radius, y + radius), id).toBe(true);
        expect(stretch, id).toBeGreaterThan(0.5);
      }
      for (const [x, y] of parts!.lamps) expect(inside(x, y), id).toBe(true);
      expect(inside(0, parts!.roof), id).toBe(true);
    }
  });

  it('are unknown for any other picture', () => {
    expect(movingParts('toyota-unknown-1999')).toBeUndefined();
    expect(movingParts('constructor')).toBeUndefined();
    expect(movingParts()).toBeUndefined();
  });
});

describe('the moving parts of a photo with found wheels', () => {
  const near = [320, 280, 45, 1.15] as const;
  const rear = [520, 262, 38, 1] as const;

  it('are those wheels, the usual roof and lamps beside the near hub, which are only rough', () => {
    expect(partsOfWheels([[...near], [...rear]], false)).toEqual({
      wheels: [near, rear],
      lamps: [
        [68, 191],
        [249, 194],
      ],
      roof: 64,
      rough: true,
    });
  });

  it('have the lamps on the other side in a mirrored photo', () => {
    expect(partsOfWheels([[...near], [...rear]], true).lamps).toEqual([
      [572, 191],
      [391, 194],
    ]);
  });
});
