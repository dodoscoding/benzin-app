import { searchModels } from './models';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { fromByteArray, toByteArray } from 'base64-js';
import { encode, decode } from 'fast-png';
import { catalog, red, readFinish, paint, search } from './garage';
import { loadBase } from './loadBase';

afterEach(() => {
  vi.unstubAllGlobals();
});
describe('Garaj', () => {
  it('maps one stable id to each model and year', () => {
    expect(new Set(catalog.map((c) => c.id)).size).toBeGreaterThanOrEqual(28);
    expect(new Set(catalog.map((c) => c.id)).size).toBe(catalog.length);
    expect(search('C180 2012')[0]?.name).toContain('Coupé');
    expect(search('C180 2013')).toHaveLength(0);
    expect(search('BMW 3 Serisi').map((x) => x.year)).toEqual(
      expect.arrayContaining([2008, 2023]),
    );
    for (const term of ['Mercedes A serisi', 'VW golf', 'Škoda Octavia', 'Škoda Superb'])
      expect(new Set(search(term).map((x) => x.name)).size, term).toBe(1);
  });
  it('rejects stale, corrupt and invalid preferences', () => {
    const valid = { id: catalog[0].id, color: '#abc123' };
    expect(readFinish(JSON.stringify(valid))).toEqual(valid);
    for (const raw of [
      null,
      '{',
      JSON.stringify({ ...valid, id: 'unknown' }),
      JSON.stringify({ ...valid, color: ['#abc123'] }),
    ])
      expect(readFinish(raw)).toBeUndefined();
  });
  it('does not download while browsing or painting', async () => {
    const fetcher = vi.fn(async () => new Response(new Uint8Array([1, 2, 3])));
    vi.stubGlobal('fetch', fetcher);
    const signal = new AbortController().signal;
    const id = search('Golf')[0].id;
    await expect(loadBase('../secret', 'https://example.com/', signal)).rejects.toThrow();
    expect(fetcher).not.toHaveBeenCalled();
    expect(await loadBase(id, 'https://example.com/', signal)).toBe('AQID');
    expect(fetcher).toHaveBeenCalledExactlyOnceWith('https://example.com/' + id + '.png', {
      signal,
    });
  });
  it('loads the selected CDN image without a key or a server setting', async () => {
    const urls = new Set(catalog.map((car) => car.png));
    expect(urls.size).toBe(catalog.length);
    for (const url of urls) {
      if (url.startsWith('bundle:')) continue;
      expect(url).toMatch(/^https:\/\/api\.carimageryapi\.com\/img\/[a-f0-9]{2}\/[a-f0-9]+\.png$/);
    }
    const car = search('C180 2012')[0];
    const signal = new AbortController().signal;
    const fetcher = vi.fn(async () => new Response(new Uint8Array([1, 2, 3])));
    vi.stubGlobal('fetch', fetcher);
    await loadBase(car.id, '', signal);
    expect(fetcher).toHaveBeenCalledExactlyOnceWith(car.png, { signal });
  });
  it('rejects an unavailable image', async () => {
    vi.stubGlobal('fetch', async () => new Response(null, { status: 404 }));
    await expect(
      loadBase(catalog[0].id, 'https://example.com', new AbortController().signal),
    ).rejects.toThrow();
  });
  it('preserves neutral trim and transparency', () => {
    const data = new Uint8Array(600 * 400 * 4);
    data.set([190, 10, 12, 255, 70, 70, 70, 255, 200, 5, 5, 12]);
    const src = fromByteArray(encode({ width: 600, height: 400, channels: 4, data }));
    expect(paint(src, red)).toBe(src);
    const out = decode(toByteArray(paint(src, '#0000ff'))).data;
    expect(out[2]).toBeGreaterThan(out[0]);
    expect(Array.from(out.slice(3, 12))).toEqual(Array.from(data.slice(3, 12)));
    expect(() => paint(src, '#fff')).toThrow();
    expect(() => paint('aaaa', red)).toThrow();
  });
});

it('renders saved white as neutral white with depth, preserving trim and alpha', () => {
  const data = new Uint8Array(600 * 400 * 4);
  data.set([180, 30, 25, 255, 100, 12, 11, 255, 25, 25, 25, 255, 210, 30, 24, 0]);
  const src = fromByteArray(encode({ width: 600, height: 400, channels: 4, data }));
  const out = decode(toByteArray(paint(src, '#f6f5ef'))).data;
  expect(out[0]).toBeGreaterThan(230);
  expect(Math.abs(out[0] - out[2])).toBeLessThan(4);
  expect(out[4]).toBeLessThan(out[0] - 20);
  expect(Array.from(out.slice(7, 16))).toEqual(Array.from(data.slice(7, 16)));
});

it('matches exact years, series and chassis aliases in the garage', () => {
  for (const q of ['BMW 3 Serie 2008', 'BMW 3 2008', 'E90', '2008 model BMW 3 serisi'])
    expect(search(q).map((x) => x.id)).toEqual(['bmw-3-series-e90-2008']);
  for (const q of ['bmw 18i 2020', 'BMW 118i', 'bmw 1 2020', 'F40'])
    expect(search(q).map((x) => x.year)).toEqual([2020]);
  expect(search('bmw 3').every((x) => x.name.includes('3 Series'))).toBe(true);
});

it('matches series in the full model list, with the same filter as the image list', () => {
  for (const q of ['BMW 3', 'bmw 3 serie', 'BMW 3 Serisi', 'BMW3']) {
    const hits = searchModels(q);
    expect(hits.length).toBeGreaterThan(5);
    expect(hits.every((m) => /^BMW 3[ -]Series/i.test(m.name))).toBe(true);
  }
  expect(searchModels('BMW 3 2008').some((m) => m.name.includes('E90'))).toBe(true);
});
