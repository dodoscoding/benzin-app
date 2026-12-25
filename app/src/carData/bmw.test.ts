import { afterEach, expect, it, vi } from 'vitest';
import { connect } from './bmw';
const start = () =>
  connect(
    'client-123',
    { challenge: 'challenge', verifier: 'verifier' },
    new AbortController().signal,
  );
const grant = {
  verification_uri: 'https://customer.bmwgroup.com/login',
  device_code: 'device',
  user_code: 'user',
  expires_in: 90,
  interval: 5,
};
function setup(...data: unknown[]) {
  vi.useFakeTimers();
  const send = vi.fn(async (_url: string, _config: RequestInit) => Response.json(data.shift()));
  vi.stubGlobal('fetch', send);
  return send;
}
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
it('checks only primary vehicles and respects BMW polling interval', async () => {
  const send = setup(grant, { error: 'slow_down' }, { access_token: 'ok' }, [
    { mappingType: 'PRIMARY' },
    { mappingType: 'SECONDARY' },
  ]);
  const session = await start();
  expect(send.mock.calls[0][1].body).not.toContain('verifier');
  expect(await session.check()).toBeNull();
  vi.advanceTimersByTime(5000);
  expect(await session.check()).toBeNull();
  vi.advanceTimersByTime(5000);
  expect(await session.check()).toBeNull();
  expect(send).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(5000);
  expect(await session.check()).toBe(1);
  expect(send.mock.calls[3][1].headers).toMatchObject({ Authorization: 'Bearer ok' });
});
it('rejects lookalike login domains', async () => {
  setup({ ...grant, verification_uri: 'https://bmw.com.example.org/' });
  await expect(start()).rejects.toThrow();
});
it('stops before redeeming expired codes', async () => {
  const send = setup(grant);
  const session = await start();
  vi.advanceTimersByTime(90000);
  await expect(session.check()).rejects.toThrow(/süresi/);
  expect(send).toHaveBeenCalledTimes(1);
});
it('does not contact BMW after cancellation', async () => {
  const send = setup(grant);
  const session = await start();
  vi.advanceTimersByTime(5000);
  const cancel = new AbortController();
  cancel.abort();
  await expect(session.check(cancel.signal)).rejects.toThrow();
  expect(send).toHaveBeenCalledTimes(1);
});
it('never retrieves vehicles after denial', async () => {
  const send = setup(grant, { error: 'access_denied' });
  const session = await start();
  vi.advanceTimersByTime(5000);
  await expect(session.check()).rejects.toThrow(/yetki/);
  expect(send).toHaveBeenCalledTimes(2);
});
it('accepts a single mapping and consumes the session once', async () => {
  const send = setup(grant, { access_token: 'access' }, { mappingType: 'PRIMARY' });
  const session = await start();
  vi.advanceTimersByTime(5000);
  const check = new AbortController();
  expect(await session.check(check.signal)).toBe(1);
  expect(send.mock.calls[1][1].signal).toBe(check.signal);
  expect(send.mock.calls[2][1].signal).toBe(check.signal);
  await expect(session.check()).rejects.toThrow();
  expect(send).toHaveBeenCalledTimes(3);
});
