import { beforeEach, expect, it, vi } from 'vitest';

const saved = vi.fn();
const openSettings = vi.fn(async () => {});
vi.mock('react-native', () => ({
  Linking: { openSettings: () => openSettings() },
  AccessibilityInfo: {
    announceForAccessibility: () => {},
    isReduceMotionEnabled: async () => false,
    isScreenReaderEnabled: async () => false,
  },
}));
vi.mock('../haptics', () => ({ saved: () => saved(), refused: () => {}, warned: () => {}, informed: () => {} }));
const { closePopup, currentPopup, pressButton } = await import('./popup');
const { entrySaved, notSaved, carSaved, carChanged, levelNotSavedWithCar, carRead, allDataDeleted, dueDateSaved, notificationsChecked } =
  await import('./results');

const shown = () => {
  const popup = currentPopup();
  return popup && [popup.kind, popup.title];
};
beforeEach(() => {
  closePopup();
  saved.mockClear();
});

it('names the kind of entry that was saved', () => {
  entrySaved({ time: 0, litres: 30, full: true });
  expect(shown()).toEqual(['success', 'Yakıt kaydedildi']);
  entrySaved({ time: 0, km: 1200 });
  expect(shown()).toEqual(['success', 'Kilometre kaydedildi']);
  entrySaved({ time: 0, level: 0.5 });
  expect(shown()).toEqual(['success', 'Yakıt seviyesi kaydedildi']);
});

it('says that a save failed, and that nothing typed is lost', () => {
  const retry = { label: 'Tekrar dene', onPress: () => {} };
  notSaved(retry);
  expect(shown()).toEqual(['error', 'Kaydedilemedi']);
  expect(currentPopup()).toMatchObject({ detail: 'Yazdıkların formda duruyor.', button: retry });
});

it('confirms a changed car and an added one', () => {
  carSaved('changed', true);
  expect(shown()).toEqual(['success', 'Araç bilgileri kaydedildi']);
  carSaved('added', true);
  expect(shown()).toEqual(['success', 'Araç eklendi']);
});

it('shows no popup after the first car, which the tutorial follows, but lets it be felt', () => {
  carSaved('first', true);
  expect(currentPopup()).toBeUndefined();
  expect(saved).toHaveBeenCalledOnce();
});

it('warns when a car is saved without its picture, also the first one', () => {
  for (const how of ['changed', 'added', 'first'] as const) {
    closePopup();
    carSaved(how, false);
    expect(shown()).toEqual(['warning', 'Araç kaydedildi']);
    expect(currentPopup()?.detail).toBe(
      'Görsel seçimi kaydedilemedi. Garajdan tekrar seçebilirsin.',
    );
  }
  expect(saved).not.toHaveBeenCalled();
});

it('offers no retry once another car is active', () => {
  carChanged();
  expect(shown()).toEqual(['error', 'Kaydedilemedi']);
  expect(currentPopup()).toMatchObject({
    detail: 'Aktif araç değişti. Lütfen tekrar dene.',
    button: { label: 'Tamam' },
  });
});

it('says that only the level of a saved car was lost', () => {
  levelNotSavedWithCar({ label: 'Tekrar dene', onPress: () => {} });
  expect(shown()).toEqual(['error', 'Yakıt seviyesi kaydedilemedi']);
  expect(currentPopup()?.detail).toBe('Araç bilgileri kaydedildi.');
});

it('tells a reading of the car account in a popup only, and leaves the rest beside the button', () => {
  const retry = { label: 'Tekrar dene', onPress: () => {} };
  expect(carRead({ note: 'Yeni veri yok.' }, retry)).toBe('Yeni veri yok.');
  expect(currentPopup()).toBeUndefined();
  expect(carRead({ note: '30 L kaydedildi.', saved: 'fuel' }, retry)).toBe('');
  expect(shown()).toEqual(['success', 'Yakıt seviyesi kaydedildi']);
  expect(carRead({ note: 'Lastik basınçları alındı.', saved: 'tyres' }, retry)).toBe('');
  expect(shown()).toEqual(['success', 'Lastik basıncı kaydedildi']);
  expect(carRead({ note: 'Kaydedilemedi.', failed: true }, retry)).toBe('');
  expect(shown()).toEqual(['error', 'Kaydedilemedi']);
  expect(currentPopup()?.button).toBe(retry);
});

it('says how deleting all data ended', () => {
  allDataDeleted('deleted');
  expect(shown()).toEqual(['success', 'Tüm veriler silindi']);
  allDataDeleted('incomplete');
  expect(shown()).toEqual(['error', 'Silme tamamlanmadı']);
  expect(currentPopup()?.detail).toBe('Bazı veriler telefonda kalmış olabilir. Tekrar dene.');
  allDataDeleted('nothingDeleted');
  expect(shown()).toEqual(['error', 'Hiçbir şey silinmedi']);
  expect(currentPopup()?.detail).toBe('Takip durdurulamadı. Tekrar dene.');
});

it('warns, and only warns, about a due date saved with notifications off', () => {
  dueDateSaved(false);
  expect(shown()).toEqual(['warning', 'Tarih kaydedildi, bildirimler kapalı']);
  expect(currentPopup()?.button?.label).toBe('Ayarları aç');
  pressButton();
  expect(openSettings).toHaveBeenCalledOnce();
  dueDateSaved(true);
  expect(shown()).toEqual(['success', 'Tarih kaydedildi']);
});

it('tells whether notifications are on, with the way to the settings when off', () => {
  notificationsChecked(true);
  expect(shown()).toEqual(['info', 'Bildirim izni açık']);
  expect(currentPopup()?.button).toBeUndefined();
  notificationsChecked(false);
  expect(shown()).toEqual(['warning', 'Bildirim izni kapalı']);
  expect(currentPopup()?.button?.label).toBe('Ayarları aç');
});

it('says so when the settings could not be opened', async () => {
  openSettings.mockRejectedValueOnce(new Error('denied'));
  dueDateSaved(false);
  pressButton();
  await vi.waitFor(() => expect(shown()).toEqual(['error', 'Ayarlar açılamadı']));
});
