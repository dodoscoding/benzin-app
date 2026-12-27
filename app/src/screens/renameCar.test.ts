import { beforeEach, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({
  AccessibilityInfo: {
    announceForAccessibility: () => {},
    isReduceMotionEnabled: async () => false,
    isScreenReaderEnabled: async () => false,
  },
}));
vi.mock('../haptics', () => ({ saved: () => {}, refused: () => {}, warned: () => {}, informed: () => {} }));
let active = 1;
vi.mock('../db/fleet', () => ({ fleet: () => ({ active }) }));
const saveCar = vi.fn((_car: { name: string }, _confirmed: boolean): string | null => null);
vi.mock('../db/history', () => ({ readHistory: () => ({ car: { name: 'Golf' } }), saveCar }));
const { closePopup, currentPopup, pressButton } = await import('../popup/popup');
const { renameCar } = await import('./renameCar');

const shown = () => [currentPopup()?.kind, currentPopup()?.title];
beforeEach(() => {
  closePopup();
  vi.clearAllMocks();
  active = 1;
});

it('saves the trimmed name and confirms it', () => {
  renameCar(1, '  Kara Şimşek ');
  expect(saveCar).toHaveBeenCalledWith({ name: 'Kara Şimşek' }, true);
  expect(shown()).toEqual(['success', 'Araç adı kaydedildi']);
});

it('refuses an empty name and another car', () => {
  renameCar(1, '  ');
  expect(shown()).toEqual(['error', 'Araç adı boş olamaz.']);
  renameCar(2, 'Polo');
  expect(currentPopup()?.detail).toBe('Aktif araç değişti. Lütfen tekrar dene.');
  expect(saveCar).not.toHaveBeenCalled();
});

it('offers the same name again after a failed save', () => {
  saveCar.mockImplementationOnce(() => {
    throw new Error('disk I/O error');
  });
  renameCar(1, 'Polo');
  expect(shown()).toEqual(['error', 'İsim kaydedilemedi.']);
  pressButton();
  expect(shown()).toEqual(['success', 'Araç adı kaydedildi']);
});
