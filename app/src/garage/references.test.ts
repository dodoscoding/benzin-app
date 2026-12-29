/// <reference types="node" />
import { readFileSync, readdirSync } from 'node:fs';
import { it, expect, vi } from 'vitest';
import { decode } from 'fast-png';
import { toByteArray } from 'base64-js';
import { catalog, paint, red, readFinish } from './garage';
import { loadBase } from './loadBase';
import popular from './popular.json';

it('opens each popular reference offline, recolors bodywork and retains transparency', async () => {
  const fetcher = vi.fn(() => {
    throw Error('Unexpected network request');
  });
  vi.stubGlobal('fetch', fetcher);
  try {
    const unique = new Set<string>();
    for (const { make, model, kktc } of popular) {
      const name = make + ' ' + model;
      const rows = catalog.filter((c) => c.name === name && c.png === 'bundle:' + c.id);
      expect(rows, name).toHaveLength(1);
      const car = rows[0];
      expect(!!car.kktc).toBe(kktc);
      const finish = { id: car.id, color: '#1984ed' };
      expect(readFinish(JSON.stringify(finish))).toEqual(finish);
      const src = await loadBase(car.id, '', new AbortController().signal);
      if (!src) throw Error(name);
      unique.add(src);
      const original = decode(toByteArray(paint(src, red))).data;
      const blue = decode(toByteArray(paint(src, finish.color))).data;
      let changed = 0,
        clear = 0;
      for (let i = 0; i < original.length; i += 4) {
        if (original[i + 3] !== blue[i + 3]) throw Error('Alpha changed: ' + name);
        if (!blue[i + 3]) clear++;
        if (blue[i + 2] > original[i + 2] + 20 && blue[i] < original[i] - 20) changed++;
      }
      expect(clear, name).toBeGreaterThan(10000);
      expect(changed, name).toBeGreaterThan(2000);
    }
    expect(unique.size).toBe(60);
    expect(fetcher).not.toHaveBeenCalled();
  } finally {
    vi.unstubAllGlobals();
  }
}, 120000);

it('bundles every picture in the folder under its own name, for the catalog', () => {
  const code = readFileSync(new URL('./references.ts', import.meta.url), 'utf8');
  const bundled = [...code.matchAll(/^  '(.+)': \(\) => require\('\.\/references\/\1\.png'\),$/gm)];
  const ids = bundled.map(([, id]) => id).sort();
  const files = readdirSync(new URL('./references', import.meta.url));
  expect(files.map((file) => file.replace('.png', '')).sort()).toEqual(ids);
  const wanted = catalog.flatMap(({ png }) => png.match(/^bundle:(.+)$/)?.[1] ?? []);
  expect([...new Set(wanted)].sort()).toEqual(ids);
});
