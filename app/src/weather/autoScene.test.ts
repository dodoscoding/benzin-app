import { beforeEach, expect, it, vi } from 'vitest';

const kept = vi.hoisted(() => new Map<string, string>());
vi.mock('expo-sqlite/kv-store', () => ({
  default: {
    getItemSync: (key: string) => kept.get(key) ?? null,
    setItemSync: (key: string, value: string) => void kept.set(key, value),
    removeItemSync: (key: string) => void kept.delete(key),
  },
}));
vi.mock('react-native', () => ({
  AppState: { currentState: 'active', addEventListener: () => ({ remove() {} }) },
}));
const weatherPlace = vi.hoisted(() => vi.fn());
vi.mock('./place', () => ({ weatherPlace }));

const NOW = new Date(2026, 11, 27, 12, 0).getTime();
const HOUR = 3_600_000;
const start = NOW / 1000 - 12 * 3600;
const rainy = {
  hourly: {
    time: Array.from({ length: 72 }, (_, i) => start + i * 3600),
    weather_code: Array.from({ length: 72 }, () => 61),
  },
  daily: { sunrise: [start + 8 * 3600], sunset: [start + 18 * 3600] },
};
const request = vi.fn();

async function app() {
  vi.resetModules();
  const auto = await import('./autoScene');
  const { savedScene, skyPlace } = await import('../screens/savedScene');
  const { answerWeather } = await import('./consent');
  return { ...auto, savedScene, skyPlace, answerWeather };
}

beforeEach(() => {
  kept.clear();
  vi.useFakeTimers({ now: NOW, toFake: ['Date'] });
  weatherPlace
    .mockReset()
    .mockResolvedValue({ from: 'phone', latitude: 41.0123, longitude: 29.06 });
  request.mockReset().mockResolvedValue({ ok: true, json: async () => rainy });
  vi.stubGlobal('fetch', request);
});

it('sends nothing before the driver agreed, and follows the time of day', async () => {
  const { chooseScene, refreshSky, savedScene, answerWeather, sceneNote } = await app();
  // Agreeing on the tyre page is not agreeing to this.
  answerWeather(true);
  expect(chooseScene('auto')).toBe(true);
  await refreshSky();
  expect(weatherPlace).not.toHaveBeenCalled();
  expect(request).not.toHaveBeenCalled();
  expect(savedScene()).toBe('sunny');
  expect(sceneNote()).toMatch(/yalnızca saate göre/);
});

it('shows the weather once agreed, with a rounded place, at most once an hour', async () => {
  const { chooseScene, agreeToSceneWeather, refreshSky, savedScene, sceneNote } = await app();
  chooseScene('auto');
  await agreeToSceneWeather();
  expect(savedScene()).toBe('rain');
  expect(sceneNote()).toMatch(/Open-Meteo/);
  expect(request.mock.calls[0]![0]).toContain('latitude=41.0&longitude=29.1&');
  await refreshSky();
  expect(request).toHaveBeenCalledTimes(1);
  vi.setSystemTime(NOW + HOUR);
  await refreshSky();
  expect(request).toHaveBeenCalledTimes(2);
  expect(chooseScene('auto')).toBe(false);
});

it('asks for no weather while the driver chose a scene', async () => {
  const { chooseScene, agreeToSceneWeather, refreshSky, savedScene, sceneNote } = await app();
  chooseScene('auto');
  await agreeToSceneWeather();
  chooseScene('snow');
  vi.setSystemTime(NOW + 2 * HOUR);
  await refreshSky();
  expect(request).toHaveBeenCalledTimes(1);
  expect(savedScene()).toBe('snow');
  expect(sceneNote()).toBeUndefined();
});

it('keeps no forecast that arrives after the weather was switched off', async () => {
  const { chooseScene, agreeToSceneWeather, savedScene, answerWeather } = await app();
  chooseScene('auto');
  request.mockImplementation(async () => {
    answerWeather(false);
    return { ok: true, json: async () => rainy };
  });
  await agreeToSceneWeather();
  expect(savedScene()).toBe('sunny');
});

it('goes on by the time of day without a place or a network, and waits before it tries again', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { chooseScene, agreeToSceneWeather, refreshSky, savedScene, sceneNote } = await app();
  chooseScene('auto');
  weatherPlace.mockResolvedValueOnce({ from: 'noAccess' });
  await agreeToSceneWeather();
  expect(request).not.toHaveBeenCalled();
  expect(savedScene()).toBe('sunny');
  expect(sceneNote()).toMatch(/henüz alınamadı/);
  await refreshSky();
  expect(weatherPlace).toHaveBeenCalledTimes(1);
  vi.setSystemTime(NOW + 6 * 60_000);
  request.mockRejectedValueOnce(new Error('offline'));
  await refreshSky();
  expect(savedScene()).toBe('sunny');
  vi.setSystemTime(NOW + 12 * 60_000);
  await refreshSky();
  expect(savedScene()).toBe('rain');
});

it('gives the widgets the rounded place only while they may ask for the weather', async () => {
  const { chooseScene, agreeToSceneWeather, refreshSky, skyPlace, answerWeather } = await app();
  chooseScene('auto');
  await agreeToSceneWeather();
  expect(skyPlace()).toBe('latitude=41.0&longitude=29.1');
  chooseScene('snow');
  expect(skyPlace()).toBe('');
  chooseScene('auto');
  expect(skyPlace()).not.toBe('');
  answerWeather(false);
  expect(skyPlace()).toBe('');
  await refreshSky();
  expect(request).toHaveBeenCalledTimes(1);
});

it('asks again whoever agreed before the widgets asked for the weather', async () => {
  kept.set('weatherAnswer', 'yes');
  kept.set('sceneWeather', 'yes');
  const auto = await app();
  const { chooseScene, agreeToSceneWeather, followOnlyTheTime, refreshSky } = auto;
  const { savedScene, sceneNote, skyPlace } = auto;
  expect(chooseScene('auto')).toBe(true);
  await refreshSky();
  // The open app goes on as agreed.
  expect(savedScene()).toBe('rain');
  expect(skyPlace()).toBe('');
  expect(sceneNote()).toMatch(/yeniden dokun/);
  await agreeToSceneWeather();
  expect(skyPlace()).not.toBe('');
  followOnlyTheTime();
  expect(skyPlace()).toBe('');
  expect(savedScene()).toBe('sunny');
  expect(sceneNote()).toMatch(/yalnızca saate göre/);
});
