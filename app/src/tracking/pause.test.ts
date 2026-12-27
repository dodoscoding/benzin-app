import { beforeEach, expect, it, vi } from 'vitest';
import { isPaused, onPausedChanged, setPaused, shownPaused } from './pause';

const stored = new Map<string, string>();
const kvStore = vi.hoisted(() => ({
  getItemSync: vi.fn(),
  setItemSync: vi.fn(),
  removeItemSync: vi.fn(),
}));
vi.mock('expo-sqlite/kv-store', () => ({ default: kvStore }));

beforeEach(() => {
  stored.clear();
  kvStore.getItemSync.mockReset().mockImplementation((key) => stored.get(key) ?? null);
  kvStore.setItemSync.mockReset().mockImplementation((key, value) => void stored.set(key, value));
  kvStore.removeItemSync.mockReset().mockImplementation((key) => void stored.delete(key));
});

it('tells the listeners of a change only, until they unsubscribe', () => {
  const heard: boolean[] = [];
  const stop = onPausedChanged(() => heard.push(isPaused()));
  setPaused(false);
  setPaused(true);
  setPaused(true);
  setPaused(false);
  expect(heard).toEqual([true, false]);
  stop();
  setPaused(true);
  expect(heard).toEqual([true, false]);
});

it('only logs a listener that fails, and tells the others', () => {
  const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const other = vi.fn();
  const stops = [
    onPausedChanged(() => {
      throw new Error('broken');
    }),
    onPausedChanged(other),
  ];
  setPaused(true);
  expect(isPaused()).toBe(true);
  expect(other).toHaveBeenCalledTimes(1);
  expect(log).toHaveBeenCalledWith('Pause listener failed', expect.any(Error));
  stops.forEach((stop) => stop());
  log.mockRestore();
});

it('shows as not paused while the store can’t be read', () => {
  const log = vi.spyOn(console, 'warn').mockImplementation(() => {});
  setPaused(true);
  expect(shownPaused()).toBe(true);
  kvStore.getItemSync.mockImplementation(() => {
    throw new Error('no store');
  });
  expect(shownPaused()).toBe(false);
  log.mockRestore();
});
