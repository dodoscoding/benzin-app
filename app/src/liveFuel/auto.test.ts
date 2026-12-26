import { beforeEach, expect, it, vi } from 'vitest';

const stored = new Map<string, string>();
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: (key: string) => stored.get(key) ?? null,
    setItemSync: (key: string, value: string) => void stored.set(key, value),
    removeItemSync: (key: string) => void stored.delete(key),
  },
}));
let active = 1;
vi.mock('../db/fleet', () => ({ fleet: () => ({ active }) }));
const add = vi.fn(() => null);
vi.mock('../db/history', () => ({
  levelReadings: { add },
  readHistory: () => null,
}));
const readAdapter = vi.fn(async () => 0.5);
vi.mock('../obd/session', () => ({ readAdapter }));
let link: { carId: number } | null = null;
vi.mock('../carLink/stored', () => ({ readLink: async () => link }));
const readBmwCar = vi.fn(async () => ({ fuel: null, tyres: null }));
vi.mock('../carLink/read', () => ({ readBmwCar, saveCarData: () => 'ok' }));

let account: object | null = null;
const readAccountData = vi.fn(async () => ({ fuel: null, tyres: null }));
vi.mock('../carLink/accounts', () => ({ readAccount: async () => account, readAccountData }));

const { autoRead, ACCOUNT_EVERY, OBD_EVERY } = await import('./auto');
const { forgetAdapter, lastRead, rememberAdapter } = await import('./store');

beforeEach(() => {
  stored.clear();
  vi.clearAllMocks();
  vi.useFakeTimers({ now: 1_000_000_000 });
  active = 1;
  link = null;
  account = null;
});

it('reads nothing that the driver has not set up', async () => {
  await autoRead();
  expect(readAdapter).not.toHaveBeenCalled();
  expect(readBmwCar).not.toHaveBeenCalled();
});

it('saves what the accepted adapter says, and not again right after', async () => {
  rememberAdapter({ id: 'a', carId: 1 });
  await autoRead();
  await autoRead();
  expect(add).toHaveBeenCalledOnce();
  expect(add).toHaveBeenCalledWith({ time: Date.now(), level: 0.5 });
  vi.advanceTimersByTime(OBD_EVERY);
  await autoRead();
  expect(add).toHaveBeenCalledTimes(2);
});

it('tries the adapter again at the next opening after a failure', async () => {
  rememberAdapter({ id: 'a', carId: 1 });
  readAdapter.mockRejectedValueOnce(new Error('away'));
  await autoRead();
  expect(lastRead('obd')?.ok).toBe(false);
  await autoRead();
  expect(add).toHaveBeenCalledOnce();
});

it('saves nothing for another car, or once switched off', async () => {
  rememberAdapter({ id: 'a', carId: 2 });
  await autoRead();
  expect(readAdapter).not.toHaveBeenCalled();
  rememberAdapter({ id: 'a', carId: 1 });
  readAdapter.mockImplementationOnce(async () => (forgetAdapter(), 0.5));
  await autoRead();
  expect(add).not.toHaveBeenCalled();
});

it('asks BMW at most every half hour, also after a failure', async () => {
  link = { carId: 1 };
  readBmwCar.mockRejectedValueOnce(new Error('offline'));
  await autoRead();
  await autoRead();
  expect(readBmwCar).toHaveBeenCalledOnce();
  vi.advanceTimersByTime(ACCOUNT_EVERY);
  await autoRead();
  expect(readBmwCar).toHaveBeenCalledTimes(2);
  expect(lastRead('bmw')).toMatchObject({ ok: true, text: 'ok' });
});

it('reads another maker’s account for the active car, on its own clock', async () => {
  account = { api: 'pleos' };
  await autoRead();
  await autoRead();
  expect(readAccountData).toHaveBeenCalledOnce();
  expect(readAccountData).toHaveBeenCalledWith(1);
  active = 2;
  await autoRead();
  expect(readAccountData).toHaveBeenLastCalledWith(2);
});
