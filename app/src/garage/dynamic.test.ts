import { afterEach, expect, it, vi } from 'vitest';
import { suggestions, vehicle, parseVehicle } from './dynamic';
import { loadBase, paint, readFinish } from './garage';
import models from './models.json';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

it('round-trips vehicle identity for every suggestion and separates model years', () => {
  for (const [make, model] of models as [string, string, number[][]][]) {
    const car = vehicle(make, model, 2020)!;
    expect(parseVehicle(car.id)).toEqual(car);
  }
  const a = vehicle('Mazda', 'Demio', 2017)!;
  expect(a.id).not.toBe(vehicle('Mazda', 'Demio', 2018)?.id);
  expect(readFinish(JSON.stringify({ id: a.id, color: '#123456' }))?.id).toBe(a.id);
  expect(vehicle('Mazda', '', 2020)).toBeUndefined();
  expect(vehicle('Mazda', 'Demio', 1888)).toBeUndefined();
  expect(parseVehicle('api:2017:Mazda:%')).toBeUndefined();
  expect(suggestions('Toyota Vitz')[0].model).toBe('Vitz');
  expect(suggestions('Nissan Note')[0].periods.length).toBeGreaterThan(0);
});

it('polls a pending render with the selected year, then downloads the PNG', async () => {
  vi.useFakeTimers();
  vi.stubEnv('EXPO_PUBLIC_GARAGE_API', 'https://garage.example');
  const url = 'https://api.carimageryapi.com/img/aa/aabb.png';
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ retry: 3 }, { status: 202 }))
    .mockResolvedValueOnce(Response.json({ png: url }))
    .mockResolvedValueOnce(new Response(new Uint8Array([1, 2, 3])));
  vi.stubGlobal('fetch', fetcher);
  const task = loadBase(vehicle('Mazda', 'Demio', 2016)!.id, '', new AbortController().signal);
  await vi.advanceTimersByTimeAsync(2999);
  expect(fetcher).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(1);
  expect(await task).toBe('AQID');
  expect(fetcher.mock.calls[0][0]).toBe(
    'https://garage.example/image?make=Mazda&model=Demio&year=2016',
  );
  expect(fetcher.mock.calls[2][0]).toBe(url);
});

it('does not retry quota errors', async () => {
  vi.stubEnv('EXPO_PUBLIC_GARAGE_API', 'https://garage.example');
  const fetcher = vi.fn().mockResolvedValue(new Response(null, { status: 402 }));
  vi.stubGlobal('fetch', fetcher);
  await expect(
    loadBase(vehicle('Honda', 'Fit', 2020)!.id, '', new AbortController().signal, true),
  ).rejects.toThrow('kota');
  expect(fetcher).toHaveBeenCalledTimes(1);
});

it('opens and paints the previously saved 2017 Demio without a network connection', async () => {
  vi.stubGlobal('fetch', vi.fn());
  const source = await loadBase(
    vehicle('Mazda', 'Demio', 2017)!.id,
    '',
    new AbortController().signal,
  );
  expect(paint(source!, '#225297')).not.toBe(source);
  expect(fetch).not.toHaveBeenCalled();
}, 90000);

it('reopening a 2020+ selection without a matching image never requests a render', async () => {
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  for (const year of [2020, 2024]) {
    const car = vehicle('Toyota', 'Corolla', year)!;
    expect(await loadBase(car.id, '', new AbortController().signal)).toBeUndefined();
  }
  expect(fetcher).not.toHaveBeenCalled();
});
it('uses the exact catalog year for a saved dynamic id, without a provider call', async () => {
  const fetcher = vi.fn().mockResolvedValue(new Response(new Uint8Array([1, 2, 3])));
  vi.stubGlobal('fetch', fetcher);
  const signal = new AbortController().signal;
  const car = vehicle('Toyota', 'Corolla', 2025)!;
  expect(await loadBase(car.id, 'https://local.example', signal)).toBe('AQID');
  expect(fetcher).toHaveBeenCalledExactlyOnceWith('https://local.example/toyota-corolla-2025.png', {
    signal,
  });
});
