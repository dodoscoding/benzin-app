import { beforeEach, expect, it, vi } from 'vitest';

type Button = { text: string; onPress?: () => void };
const alert = vi.fn((_title: string, _text?: string, _buttons?: Button[]) => {});
vi.mock('react-native', () => ({
  Alert: { alert },
  AccessibilityInfo: {
    announceForAccessibility: () => {},
    isReduceMotionEnabled: async () => false,
    isScreenReaderEnabled: async () => false,
  },
}));
const askingToDelete = vi.fn();
vi.mock('../haptics', () => ({ askingToDelete, saved: () => {}, refused: () => {}, warned: () => {}, informed: () => {} }));
const { askToDelete } = await import('./askToDelete');
const { closePopup, currentPopup } = await import('../popup/popup');

const confirm = () => alert.mock.lastCall![2]![1]!.onPress!();
beforeEach(() => {
  vi.clearAllMocks();
  closePopup();
});

it('asks first, and confirms the deletion in a popup', () => {
  const remove = vi.fn();
  askToDelete(0, remove);
  expect(askingToDelete).toHaveBeenCalledOnce();
  expect(remove).not.toHaveBeenCalled();
  expect(currentPopup()).toBeUndefined();
  confirm();
  expect(remove).toHaveBeenCalledOnce();
  expect(currentPopup()).toMatchObject({ kind: 'success', title: 'Kayıt silindi' });
});

it('says that the entry could not be deleted', () => {
  askToDelete(0, () => {
    throw new Error('disk I/O error');
  });
  confirm();
  expect(alert).toHaveBeenCalledOnce();
  expect(currentPopup()).toMatchObject({
    kind: 'error',
    title: 'Kayıt silinemedi',
    detail: 'Tekrar dene.',
  });
});
