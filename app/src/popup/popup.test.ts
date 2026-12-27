import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const announce = vi.fn();
const phone = { reduceMotion: false, voiceOver: false };
vi.mock('react-native', () => ({
  AccessibilityInfo: {
    announceForAccessibility: announce,
    isReduceMotionEnabled: async () => phone.reduceMotion,
    isScreenReaderEnabled: async () => phone.voiceOver,
  },
}));
const haptics = { saved: vi.fn(), popupClosed: vi.fn() };
vi.mock('../haptics', () => haptics);
const { showPopup, closePopup, currentPopup, swipeAway, subscribe, LANDS_AFTER } =
  await import('./popup');

const after = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const title = () => currentPopup()?.title;
const success = (text = 'Yakıt kaydedildi') => showPopup({ kind: 'success', title: text });

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  Object.assign(phone, { reduceMotion: false, voiceOver: false });
});
afterEach(() => {
  closePopup();
  vi.useRealTimers();
});

it('keeps a success popup for 3 seconds', async () => {
  success();
  expect(title()).toBe('Yakıt kaydedildi');
  await after(2999);
  expect(title()).toBe('Yakıt kaydedildi');
  await after(1);
  expect(currentPopup()).toBeUndefined();
});

it('gives a new popup the place of the old one, with a fresh time', async () => {
  success();
  await after(2000);
  success('Kilometre kaydedildi');
  await after(2000);
  expect(title()).toBe('Kilometre kaydedildi');
  await after(1000);
  expect(currentPopup()).toBeUndefined();
});

it('plays the success haptic once, as the card lands, and reads the popup out once', async () => {
  success();
  await after(0);
  expect(haptics.saved).not.toHaveBeenCalled();
  await after(LANDS_AFTER);
  await after(3000);
  expect(haptics.saved).toHaveBeenCalledOnce();
  expect(announce.mock.calls).toEqual([['Yakıt kaydedildi']]);
});

it('lands at once with Reduce Motion', async () => {
  phone.reduceMotion = true;
  success();
  await after(0);
  expect(haptics.saved).toHaveBeenCalledOnce();
});

it('plays nothing for a popup replaced before it landed', async () => {
  success();
  success('Kilometre kaydedildi');
  await after(LANDS_AFTER);
  expect(haptics.saved).toHaveBeenCalledOnce();
  expect(announce.mock.calls).toEqual([['Kilometre kaydedildi']]);
});

it('closes at once on a swipe, with one light tick', () => {
  success();
  swipeAway();
  swipeAway();
  expect(currentPopup()).toBeUndefined();
  expect(haptics.popupClosed).toHaveBeenCalledOnce();
});

it('tells its followers about a new popup and about its closing', async () => {
  const seen: (string | undefined)[] = [];
  const stop = subscribe(() => seen.push(title()));
  success();
  await after(3000);
  stop();
  success();
  expect(seen).toEqual(['Yakıt kaydedildi', undefined]);
});
