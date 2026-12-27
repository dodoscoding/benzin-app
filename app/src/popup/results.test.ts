import { beforeEach, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({
  AccessibilityInfo: {
    announceForAccessibility: () => {},
    isReduceMotionEnabled: async () => false,
    isScreenReaderEnabled: async () => false,
  },
}));
vi.mock('../haptics', () => ({ saved: () => {} }));
const { closePopup, currentPopup } = await import('./popup');
const { entrySaved } = await import('./results');

const shown = () => {
  const popup = currentPopup();
  return popup && [popup.kind, popup.title];
};
beforeEach(closePopup);

it('names the kind of entry that was saved', () => {
  entrySaved({ time: 0, litres: 30, full: true });
  expect(shown()).toEqual(['success', 'Yakıt kaydedildi']);
  entrySaved({ time: 0, km: 1200 });
  expect(shown()).toEqual(['success', 'Kilometre kaydedildi']);
  entrySaved({ time: 0, level: 0.5 });
  expect(shown()).toEqual(['success', 'Yakıt seviyesi kaydedildi']);
});
