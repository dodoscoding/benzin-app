import { beforeEach, expect, it, vi } from 'vitest';
import { chooseCarMark, savedCarMark } from './carMark';

const { kept, broken } = vi.hoisted(() => ({
  kept: new Map<string, string>(),
  broken: { now: false },
}));
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: (key: string) => {
      if (broken.now) throw new Error('locked');
      return kept.get(key) ?? null;
    },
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

it('starts with the model, and keeps another choice', () => {
  expect(savedCarMark()).toBe('model');
  chooseCarMark('photo');
  expect(savedCarMark()).toBe('photo');
});

it('falls back to the model for what another version stored', () => {
  kept.set('mapCar', 'rocket');
  expect(savedCarMark()).toBe('model');
});

it('still follows a choice that can’t be stored', () => {
  broken.now = true;
  const warned = vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(chooseCarMark('arrow')).toBe('arrow');
  expect(warned).toHaveBeenCalled();
  expect(savedCarMark()).toBe('model');
});
