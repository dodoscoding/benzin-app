import { afterEach, expect, it, vi } from 'vitest';
import { BadData, createClient, Quota, Stale, validate } from './api';
import { initial, models } from './fuel';

const snapshot = { revision: 'v1', cars: models.map(initial) };
const signal = new AbortController().signal;
function mock(...responses: Response[]) {
  const fetcher = vi.fn(async () => responses.shift()!);
  vi.stubGlobal('fetch', fetcher);
  return fetcher;
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
it('refreshes once on 401 and retries the read', async () => {
  const send = mock(
    Response.json({ token: 'a' }),
    Response.json({}, { status: 401 }),
    Response.json({ token: 'b' }),
    Response.json(snapshot),
  );
  expect(await createClient().sync(signal)).toEqual({ renewed: true, snapshot });
  expect(send).toHaveBeenCalledTimes(4);
});
it('holds all requests during Retry-After', async () => {
  vi.useFakeTimers();
  const send = mock(
    Response.json({ token: 'a' }),
    Response.json({}, { status: 429, headers: { 'Retry-After': '5' } }),
    Response.json(snapshot),
  );
  const client = createClient();
  await expect(client.sync(signal)).rejects.toThrow(Quota);
  vi.advanceTimersByTime(4999);
  await expect(client.sync(signal)).rejects.toThrow(Quota);
  expect(send).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(1);
  expect((await client.sync(signal)).snapshot).toEqual(snapshot);
});
it('does not replay a change against newer data', async () => {
  const send = mock(Response.json({ token: 'a' }), Response.json({}, { status: 409 }));
  await expect(
    createClient().sync(signal, { revision: 'old', index: 1, action: 50 }),
  ).rejects.toThrow(Stale);
  expect(send).toHaveBeenCalledTimes(2);
});
it('rejects mixed up, impossible and incomplete responses', () => {
  for (const cars of [
    [...snapshot.cars].reverse(),
    snapshot.cars.slice(1),
    snapshot.cars.map((t) => ({ ...t, ml: -1 })),
    snapshot.cars.map((t) => ({ ...t, ml: t.ml + 1 })),
  ]) {
    expect(() => validate({ revision: 'v', cars })).toThrow(BadData);
  }
});
