/// <reference types="node" />
import { expect, it } from 'vitest';
import { decode } from 'fast-png';
import { toByteArray } from 'base64-js';
import { catalog, paint, red } from './garage';
import { loadBase } from './loadBase';

const port = process.env.GARAGE_TEST_PORT;
const live = process.env.GARAGE_TEST_CDN === '1';
it.skipIf(!port && !live)(
  'serves one transparent PNG per model and preserves alpha for all finishes',
  async () => {
    const root = live ? '' : 'http://localhost:' + Number(port) + '/garage/v1';
    const colors = [
      red,
      '#17191e',
      '#f6f5ef',
      '#a6b0bb',
      '#225297',
      '#145646',
      '#7927da',
      '#17abcd',
    ];
    for (const { id } of catalog) {
      const source = await loadBase(id, root, new AbortController().signal);
      if (process.env.GARAGE_COMPARE_LOCAL === '1') {
        const { readFileSync } = await import('node:fs');
        const original = readFileSync('../garage-assets/' + id + '.png');
        // The bundled files are packed smaller, so only their pixels are the same.
        const pixels = [original, toByteArray(source)].map((png) => Buffer.from(decode(png).data));
        expect(pixels[0].equals(pixels[1]), id).toBe(true);
      }
      const { data } = decode(toByteArray(source));
      const variants = new Set<string>();
      for (const color of colors) {
        const png = paint(source, color);
        const pixels = decode(toByteArray(png)).data;
        let clear = 0;
        for (let i = 3; i < pixels.length; i += 4) {
          if (pixels[i] !== data[i]) throw Error('Alpha changed ' + id);
          if (!pixels[i]) clear++;
        }
        expect(clear).toBeGreaterThan(10000);
        variants.add(png);
      }
      expect(variants.size, id).toBe(colors.length);
    }
  },
  240000,
);
