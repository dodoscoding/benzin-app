import { toByteArray } from 'base64-js';
import { decode } from 'fast-png';
import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { usualStance } from '../screens/stance';
import { findWheels } from './findWheels';
import { readStance } from './garage';
import { movingParts } from './movingParts';
import { bundledPhoto } from './references';

const bundled = readdirSync(new URL('./references', import.meta.url)).map((file) =>
  file.replace('.json', ''),
);

describe('the wheels found in a photo', () => {
  it('are those measured for the bundled photos, or none', () => {
    let close = 0;
    const times: number[] = [];
    const off: string[] = [];
    for (const id of bundled) {
      const source = bundledPhoto(id);
      const pixels = decode(toByteArray(source));
      const stance = readStance(source) ?? usualStance;
      const start = performance.now();
      const found = findWheels(pixels, stance);
      times.push(performance.now() - start);
      if (!found) continue;
      const measured = movingParts(id)!.wheels;
      const away = found.map(([x, y], i) => Math.hypot(x - measured[i][0], y - measured[i][1]));
      if (Math.max(...away) <= 7) close++;
      if (Math.max(...away) > 14) off.push(id);
    }
    times.sort((a, b) => a - b);
    console.log(
      `wheels within 7 px in ${close} of ${bundled.length}; median ${times[times.length >> 1].toFixed(1)} ms`,
    );
    expect(off).toEqual([]);
    expect(close).toBeGreaterThanOrEqual(50);
  }, 60000);

  it('are none in an empty picture', () => {
    const empty = { data: new Uint8Array(600 * 400 * 4), width: 600, height: 400 };
    expect(findWheels(empty, usualStance)).toBeUndefined();
  });
});
