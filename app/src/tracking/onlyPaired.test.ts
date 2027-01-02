import { expect, it, vi } from 'vitest';
import { onlyPaired, setOnlyPaired } from './onlyPaired';

const stored = vi.hoisted(() => new Map<string, string>());
const getItemSync = vi.hoisted(() => vi.fn((key: string) => stored.get(key) ?? null));
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync,
    setItemSync: (key: string, value: string) => void stored.set(key, value),
    removeItemSync: (key: string) => void stored.delete(key),
  },
}));

it('keeps every drive until the driver chooses otherwise, and when the choice cannot be read', () => {
  expect(onlyPaired()).toBe(false);
  setOnlyPaired(true);
  expect(onlyPaired()).toBe(true);
  vi.spyOn(console, 'warn').mockImplementationOnce(() => {});
  getItemSync.mockImplementationOnce(() => {
    throw new Error('broken');
  });
  expect(onlyPaired()).toBe(false);
  setOnlyPaired(false);
  expect(onlyPaired()).toBe(false);
});
