import { beforeEach, expect, it, vi } from 'vitest';
import type { Tyres } from './advice';
import { addTemperature, forgetTyreChecks, readTyres, saveTyres } from './tyreStore';

const kept = vi.hoisted(() => new Map<string, string>());
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: (key: string) => kept.get(key) ?? null,
    setItemSync: (key: string, value: string) => void kept.set(key, value),
    removeItemSync: (key: string) => void kept.delete(key),
    getAllKeysSync: () => [...kept.keys()],
  },
}));

const measured = {
  frontLeft: 2.2,
  frontRight: 2.2,
  rearLeft: 2.1,
  rearRight: 2.1,
  unit: 'bar',
  time: 1000,
  temperature: null,
} as const;
const label = { front: 2.4, rear: 2.3, unit: 'bar' } as const;

/** Today's temperature, after something else happened while it was fetched. */
const after = (meanwhile: () => void) => async () => {
  meanwhile();
  return 12;
};

beforeEach(() => {
  kept.clear();
  saveTyres(1, { measured });
});

it('adds the temperature to the measurement, keeping a label saved meanwhile', async () => {
  const next = await addTemperature(
    1,
    1000,
    after(() => saveTyres(1, { label, measured })),
  );
  const expected: Tyres = { label, measured: { ...measured, temperature: 12 } };
  expect(next).toEqual(expected);
  expect(readTyres(1)).toEqual(expected);
});

it('leaves a newer measurement as it is', async () => {
  const newer = { ...measured, time: 2000 };
  expect(
    await addTemperature(
      1,
      1000,
      after(() => saveTyres(1, { measured: newer })),
    ),
  ).toBeUndefined();
  expect(readTyres(1)).toEqual({ measured: newer });
});

it('brings nothing back after the data was deleted', async () => {
  expect(await addTemperature(1, 1000, after(forgetTyreChecks))).toBeUndefined();
  expect(kept.size).toBe(0);
});

it.each([null, undefined])('writes nothing when the temperature is %s', async (temperature) => {
  expect(await addTemperature(1, 1000, async () => temperature)).toBeUndefined();
  expect(readTyres(1)).toEqual({ measured });
});

it('only logs a failure', async () => {
  const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const failing = () => Promise.reject(new Error('offline'));
  expect(await addTemperature(1, 1000, failing)).toBeUndefined();
  expect(readTyres(1)).toEqual({ measured });
  expect(log).toHaveBeenCalledWith('Tyre temperature not added', expect.any(Error));
  log.mockRestore();
});
