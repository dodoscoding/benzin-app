import { describe, it, expect, vi, afterEach } from 'vitest';
import { fromByteArray, toByteArray } from 'base64-js';
import { encode, decode } from 'fast-png';
import { catalog, red, readFinish, loadBase, paint, search } from './garage';

afterEach(() => {
  vi.unstubAllGlobals();
});
describe('Garaj', () => {
  it('maps one stable id to each model and year', () => {
    expect(new Set(catalog.map((c) => c.id)).size).toBe(catalog.length);
    expect(search('C180 2012')[0]?.name).toContain('Coupé');
    expect(search('C180 2013')).toHaveLength(0);
    for (const term of [
      'BMW 3 Serisi',
      'Mercedes A serisi',
      'VW golf',
      'Škoda Octavia',
      'Škoda Superb',
    ])
      expect(search(term)).toHaveLength(1);
  });
  it('keeps the KKTC selection searchable within the global catalog', () => {
    expect(catalog.length).toBeGreaterThanOrEqual(102);
    expect(search('', true)).toHaveLength(80);
    for (const query of ['Fit', 'Note 2013', 'Swift', 'Mazda 2', 'Prius']) {
      const car = search(query, true)[0];
      expect(car).toBeDefined();
      expect(search(query)).toContain(car);
      const finish = { id: car.id, color: '#ab12cd' };
      expect(readFinish(JSON.stringify(finish))).toEqual(finish);
    }
    expect(search('Tesla', true)).toHaveLength(0);
    expect(search('Tesla').length).toBeGreaterThan(0);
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
