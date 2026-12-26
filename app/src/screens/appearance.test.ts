import { beforeEach, expect, it, vi } from 'vitest';
import { appearanceFrom, applyAppearance, chooseAppearance, savedAppearance } from './appearance';

const { kept, setColorScheme } = vi.hoisted(() => ({
  kept: new Map<string, string>(),
  setColorScheme: vi.fn(),
}));
vi.mock('react-native', () => ({ Appearance: { setColorScheme } }));
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: (key: string) => kept.get(key) ?? null,
    setItemSync: (key: string, value: string) => kept.set(key, value),
  },
}));

beforeEach(() => {
  kept.clear();
  setColorScheme.mockClear();
});

it('follows the phone until the driver chooses, also with an unknown stored choice', () => {
  expect(appearanceFrom(null)).toBe('auto');
  expect(appearanceFrom('sepia')).toBe('auto');
  applyAppearance();
  expect(setColorScheme).not.toHaveBeenCalled();
});

it('applies a choice at once and again on the next start', () => {
  chooseAppearance('dark');
  expect(setColorScheme).toHaveBeenLastCalledWith('dark');
  setColorScheme.mockClear();
  applyAppearance();
  expect(setColorScheme).toHaveBeenLastCalledWith('dark');
});

it('goes back to following the phone', () => {
  chooseAppearance('light');
  chooseAppearance('auto');
  expect(setColorScheme).toHaveBeenLastCalledWith('auto');
  expect(savedAppearance()).toBe('auto');
});
