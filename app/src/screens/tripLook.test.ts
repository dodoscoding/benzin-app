import { describe, expect, it, vi } from 'vitest';
import { chooseTripLook, onTripLookChanged, savedTripLook, tripLookFrom } from './tripLook';

const stored = vi.hoisted(() => new Map<string, string>());
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: (key: string) => stored.get(key) ?? null,
    setItemSync: (key: string, value: string) => void stored.set(key, value),
  },
}));

describe('the look of the trips', () => {
  it('is in colours until the driver chooses, also after an unknown choice', () => {
    expect(savedTripLook()).toBe('colour');
    expect(tripLookFrom('hologram')).toBe('colour');
  });
  it('is kept, and tells the open page', () => {
    const changed = vi.fn();
    const stop = onTripLookChanged(changed);
    chooseTripLook('satellite');
    expect(savedTripLook()).toBe('satellite');
    stop();
    chooseTripLook('colour');
    expect(changed).toHaveBeenCalledTimes(1);
  });
});
