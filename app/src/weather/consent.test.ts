import { beforeEach, expect, it, vi } from 'vitest';
import { answerWeather, forgetWeatherAnswer, weatherAnswer } from './consent';

const storage = vi.hoisted(() => {
  const kept = new Map<string, string>();
  return {
    kept,
    getItemSync: vi.fn((key: string) => kept.get(key) ?? null),
    setItemSync: vi.fn((key: string, value: string) => void kept.set(key, value)),
    removeItemSync: vi.fn((key: string) => void kept.delete(key)),
  };
});
vi.mock('expo-sqlite/kv-store', () => ({ default: storage }));

beforeEach(() => {
  forgetWeatherAnswer();
  storage.kept.clear();
});

it('is unanswered until the driver answers, and again once forgotten', () => {
  expect(weatherAnswer()).toBeUndefined();
  answerWeather(true);
  expect(weatherAnswer()).toBe('yes');
  answerWeather(false);
  expect(weatherAnswer()).toBe('no');
  forgetWeatherAnswer();
  expect(weatherAnswer()).toBeUndefined();
});

it('counts a value it can’t read as unanswered', () => {
  answerWeather(true);
  storage.kept.forEach((_, key) => storage.kept.set(key, 'true'));
  expect(weatherAnswer()).toBeUndefined();
});

it('counts a failing read as unanswered', () => {
  answerWeather(true);
  storage.getItemSync.mockImplementationOnce(() => {
    throw new Error('disk I/O error');
  });
  expect(weatherAnswer()).toBeUndefined();
});

it('is no for as long as the app runs when an answer can’t be saved', () => {
  answerWeather(true);
  storage.setItemSync.mockImplementationOnce(() => {
    throw new Error('disk full');
  });
  expect(() => answerWeather(false)).toThrow('disk full');
  expect(weatherAnswer()).toBe('no');
  answerWeather(true);
  expect(weatherAnswer()).toBe('yes');
});
