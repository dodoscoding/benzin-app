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
const haptics = { saved: vi.fn(), refused: vi.fn(), warned: vi.fn(), informed: vi.fn(), popupClosed: vi.fn() };
vi.mock('../haptics', () => haptics);
const {
  showPopup,
  closePopup,
  currentPopup,
  swipeAway,
  subscribe,
  pressButton,
  mountHost,
  topHost,
  wasDrawn,
  markDrawn,
  LANDS_AFTER,
} = await import('./popup');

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

const failure = (button?: { label: string; onPress: () => void }) =>
  showPopup({ kind: 'error', title: 'Kaydedilemedi', detail: 'Yazdıkların formda duruyor.', button });

it('keeps an error until it is closed, with one error haptic', async () => {
  failure();
  await after(60 * 60_000);
  expect(title()).toBe('Kaydedilemedi');
  expect(haptics.refused).toHaveBeenCalledOnce();
  expect(announce.mock.calls).toEqual([['Kaydedilemedi. Yazdıkların formda duruyor.']]);
});

it('gives an error without a button "Tamam", which only closes it', () => {
  failure();
  expect(currentPopup()?.button?.label).toBe('Tamam');
  pressButton();
  expect(currentPopup()).toBeUndefined();
  success();
  expect(currentPopup()?.button).toBeUndefined();
});

it('closes before the button acts, so that the action can show a popup of its own', () => {
  failure({ label: 'Tekrar dene', onPress: () => success() });
  pressButton();
  expect(title()).toBe('Yakıt kaydedildi');
});

const withButton = () =>
  showPopup({ kind: 'success', title: 'Düğmeli', button: { label: 'Aç', onPress: () => {} } });

it('keeps a popup with a button while VoiceOver is on', async () => {
  phone.voiceOver = true;
  withButton();
  await after(60_000);
  expect(title()).toBe('Düğmeli');
  success();
  await after(3000);
  expect(currentPopup()).toBeUndefined();
});

it('lets a popup with a button leave in its time without VoiceOver', async () => {
  withButton();
  await after(3000);
  expect(currentPopup()).toBeUndefined();
});

it('has only the last mounted host draw, and the root below any other', () => {
  const root = {},
    sheet = {},
    other = {};
  const leaveSheet = mountHost(sheet);
  const leaveRoot = mountHost(root, true);
  expect(topHost()).toBe(sheet);
  const leaveOther = mountHost(other);
  expect(topHost()).toBe(other);
  leaveSheet();
  expect(topHost()).toBe(other);
  leaveOther();
  expect(topHost()).toBe(root);
  leaveRoot();
  expect(topHost()).toBeUndefined();
});

it('remembers that a card was drawn, until the next popup', () => {
  success();
  expect(wasDrawn()).toBe(false);
  markDrawn();
  expect(wasDrawn()).toBe(true);
  success();
  expect(wasDrawn()).toBe(false);
});

it('keeps a warning for 5 seconds, with one warning haptic', async () => {
  showPopup({ kind: 'warning', title: 'Araç kaydedildi' });
  await after(4999);
  expect(title()).toBe('Araç kaydedildi');
  await after(1);
  expect(currentPopup()).toBeUndefined();
  expect(haptics.warned).toHaveBeenCalledOnce();
});

it('keeps an information popup for 3 seconds, with one soft tap', async () => {
  showPopup({ kind: 'info', title: 'Paylaşılacak veri yok' });
  await after(2999);
  expect(title()).toBe('Paylaşılacak veri yok');
  await after(1);
  expect(currentPopup()).toBeUndefined();
  expect(haptics.informed).toHaveBeenCalledOnce();
});
