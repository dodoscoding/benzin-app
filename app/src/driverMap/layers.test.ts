import { beforeEach, expect, it, vi } from 'vitest';
import { layersOffFrom, savedLayersOff, savedLook, switchLayer, switchLook } from './layers';

const { kept, broken } = vi.hoisted(() => ({
  kept: new Map<string, string>(),
  broken: { now: false },
}));
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: (key: string) => kept.get(key) ?? null,
    setItemSync: (key: string, value: string) => {
      if (broken.now) throw new Error('full');
      kept.set(key, value);
    },
  },
}));

beforeEach(() => {
  kept.clear();
  broken.now = false;
});

it('shows everything at first, and remembers what was switched off', () => {
  expect(savedLayersOff()).toEqual([]);
  switchLayer(switchLayer([], 'parking'), 'repair');
  expect(savedLayersOff()).toEqual(['repair', 'parking']);
  switchLayer(savedLayersOff(), 'parking');
  expect(savedLayersOff()).toEqual(['repair']);
});

it('ignores what it can’t read, or what another version stored', () => {
  expect(layersOffFrom('{')).toEqual([]);
  expect(layersOffFrom('{"a":1}')).toEqual([]);
  expect(layersOffFrom('["trams","own"]')).toEqual(['own']);
});

it('still switches a layer where the choice can’t be stored', () => {
  broken.now = true;
  const warned = vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(switchLayer([], 'own')).toEqual(['own']);
  expect(warned).toHaveBeenCalled();
});

it('opens as a drawing, and remembers the pictures from above', () => {
  expect(savedLook()).toBe('drawn');
  expect(switchLook('drawn')).toBe('satellite');
  expect(savedLook()).toBe('satellite');
  switchLook('satellite');
  expect(savedLook()).toBe('drawn');
});
