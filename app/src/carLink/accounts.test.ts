import { beforeEach, expect, it, vi } from 'vitest';

const kept = new Map<string, string>();
const chain = new Map<string, string>();
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: (key: string) => kept.get(key) ?? null,
    setItemSync: (key: string, value: string) => void kept.set(key, value),
  },
}));
vi.mock('expo-secure-store', () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 1,
  getItemAsync: async (key: string) => chain.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void chain.set(key, value),
  deleteItemAsync: async (key: string) => void chain.delete(key),
}));
let active = 1;
vi.mock('../db/fleet', () => ({ fleet: () => ({ active }) }));
const refreshVolvo = vi.fn();
const volvoData = vi.fn();
vi.mock('./volvo', () => ({ refreshVolvo, volvoData }));

const bmw = { refresh: vi.fn(), carData: vi.fn() };
vi.mock('./bmw', () => bmw);

vi.mock('expo-crypto', () => ({}));
vi.mock('../../modules/car-keys', () => ({}));
const jlr = { refreshJlr: vi.fn(), jlrData: vi.fn() };
vi.mock('./jlr', () => jlr);
const JLR_KEY = 'carLink.jlrKey';

const { forgetAccount, forgetAccounts, readAccount, readAccountData, saveAccount } =
  await import('./accounts');
const volvo = {
  api: 'volvo',
  vin: 'V',
  refresh: 'r1',
  apiKey: 'k',
  clientId: 'c',
  secret: 's',
} as const;
const data = { fuel: { litres: 30, time: 1 }, tyres: null };

beforeEach(async () => {
  await forgetAccounts();
  active = 1;
  vi.resetAllMocks();
  refreshVolvo.mockResolvedValue({ access: 'a', refresh: 'r2' });
  volvoData.mockResolvedValue(data);
  await saveAccount(1, volvo);
});

it('uses a refresh token once and keeps the new one', async () => {
  const answers = await Promise.all([readAccountData(1), readAccountData(1)]);
  expect(answers).toEqual([data, data]);
  expect(refreshVolvo).toHaveBeenCalledOnce();
  expect(await readAccount(1)).toMatchObject({ refresh: 'r2' });
});

it('does not save back what was removed meanwhile', async () => {
  refreshVolvo.mockImplementationOnce(async () => {
    await forgetAccount(1);
    return { access: 'a', refresh: 'r2' };
  });
  await expect(readAccountData(1)).rejects.toThrow(/kaldırıldı/);
  expect(chain.size).toBe(0);
});

it('gives nothing to another car', async () => {
  volvoData.mockImplementationOnce(async () => ((active = 2), data));
  await expect(readAccountData(1)).rejects.toThrow(/Aktif araç/);
  expect(await readAccount(2)).toBeNull();
});

it('deletes every car’s keys', async () => {
  await saveAccount(7, volvo);
  await forgetAccounts();
  expect(chain.size).toBe(0);
});

it('keeps a MINI and a BMW apart, each with its own account', async () => {
  const own = { api: 'bmw', clientId: 'c', containerId: 'k' } as const;
  await saveAccount(1, { ...own, maker: 'MINI', vin: 'M', refresh: 'm1' });
  await saveAccount(2, { ...own, maker: 'BMW', vin: 'B', refresh: 'b1' });
  bmw.refresh.mockResolvedValue({ access: 'a', refresh: 'm2' });
  bmw.carData.mockResolvedValue(data);
  expect(await readAccountData(1)).toEqual(data);
  expect(bmw.carData).toHaveBeenCalledWith('a', 'M', 'k');
  expect(await readAccount(1)).toMatchObject({ maker: 'MINI', refresh: 'm2' });
  expect(await readAccount(2)).toMatchObject({ maker: 'BMW', refresh: 'b1' });
});

it('keeps the key of Jaguar Land Rover until the last of its cars goes', async () => {
  const own = { api: 'jlr', clientId: 'c', refresh: 'r' } as const;
  chain.set(JLR_KEY, 'key');
  await saveAccount(1, { ...own, maker: 'Jaguar', vin: 'J' });
  await saveAccount(2, { ...own, maker: 'Land Rover', vin: 'L' });
  await forgetAccount(1);
  expect(chain.has(JLR_KEY)).toBe(true);
  await forgetAccount(2);
  expect(chain.size).toBe(0);
});
