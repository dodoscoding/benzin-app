import { beforeEach, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({
  AccessibilityInfo: {
    announceForAccessibility: () => {},
    isReduceMotionEnabled: async () => false,
    isScreenReaderEnabled: async () => false,
  },
}));
vi.mock('../haptics', () => ({ saved: () => {}, refused: () => {}, warned: () => {}, informed: () => {} }));
const { closePopup, currentPopup, pressButton, showPopup } = await import('./popup');
const { retryButton, retrySlot } = await import('./retry');

let car = 1;
beforeEach(() => {
  closePopup();
  car = 1;
});
const offer = (latest: () => (() => void | false) | undefined) =>
  showPopup({ kind: 'error', title: 'Kaydedilemedi', button: retryButton(latest, () => car) });
const shown = () => [currentPopup()?.title, currentPopup()?.detail];

it('saves what the form holds at the time of the retry', () => {
  const save = vi.fn();
  let form = () => save('old');
  offer(() => form);
  form = () => save('corrected');
  expect(currentPopup()?.button?.label).toBe('Tekrar dene');
  pressButton();
  expect(save.mock.calls).toEqual([['corrected']]);
  expect(currentPopup()).toBeUndefined();
});

it('saves nothing once the form is gone, and says why', () => {
  offer(() => undefined);
  pressButton();
  expect(shown()).toEqual(['Kaydedilemedi', 'Form kapandı. Yeniden açıp kaydet.']);
  expect(currentPopup()?.kind).toBe('error');
});

it('says the same when the form is now open on something else', () => {
  offer(() => () => false);
  pressButton();
  expect(shown()).toEqual(['Kaydedilemedi', 'Form kapandı. Yeniden açıp kaydet.']);
});

it('saves nothing for another car, and says why', () => {
  const save = vi.fn();
  offer(() => save);
  car = 2;
  pressButton();
  expect(save).not.toHaveBeenCalled();
  expect(shown()).toEqual(['Kaydedilemedi', 'Aktif araç değişti. Lütfen tekrar dene.']);
});

it('holds the save of a form until the form is gone', () => {
  const save = vi.fn();
  const form = retrySlot<string>(() => car);
  const leave = form.keep(save);
  showPopup({ kind: 'error', title: 'Kaydedilemedi', button: form.button('label') });
  pressButton();
  expect(save.mock.calls).toEqual([['label']]);
  showPopup({ kind: 'error', title: 'Kaydedilemedi', button: form.button('label') });
  leave();
  pressButton();
  expect(save).toHaveBeenCalledOnce();
  expect(currentPopup()?.detail).toBe('Form kapandı. Yeniden açıp kaydet.');
});

it('offers no retry when the car can’t be read, and still shows the error', () => {
  const broken = () => {
    throw new Error('database');
  };
  const button = retryButton(() => () => {}, broken);
  expect(button).toBeUndefined();
  expect(retrySlot(broken).button()).toBeUndefined();
});

it('saves nothing when the car can’t be read at the tap, and says so', () => {
  const save = vi.fn();
  let broken = false;
  showPopup({
    kind: 'error',
    title: 'Kaydedilemedi',
    button: retryButton(
      () => save,
      () => {
        if (broken) throw new Error('database');
        return 1;
      },
    ),
  });
  broken = true;
  pressButton();
  expect(save).not.toHaveBeenCalled();
  expect(currentPopup()).toMatchObject({ title: 'Kaydedilemedi', button: { label: 'Tamam' } });
});
