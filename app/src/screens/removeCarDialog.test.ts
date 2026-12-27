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
vi.mock('../haptics', () => ({ saved: () => {}, refused: () => {}, warned: () => {}, informed: () => {} }));
let garage: { id: number }[];
let riding: number | null;
let broken = false;
vi.mock('../db/fleet', () => ({
  cars: () => garage,
  removeCar: (id: number) => {
    if (riding === id) return false;
    if (broken) throw new Error('database');
    garage = garage.filter((car) => car.id !== id);
    return true;
  },
}));
const stopTracking = vi.fn(async () => {});
vi.mock('../tracking/tracker', () => ({ stopTracking }));
const { askToRemoveCar } = await import('./removeCarDialog');
const { closePopup, currentPopup } = await import('../popup/popup');

const removed = vi.fn();
const confirm = () => alert.mock.lastCall![2]![1]!.onPress!();
beforeEach(() => {
  vi.clearAllMocks();
  garage = [{ id: 1 }, { id: 2 }];
  riding = null;
  broken = false;
  closePopup();
});

it('removes only after the driver confirms, and keeps tracking for the other car', () => {
  askToRemoveCar(1, 'Golf', removed);
  expect(garage).toHaveLength(2);
  confirm();
  expect(garage).toEqual([{ id: 2 }]);
  expect(removed).toHaveBeenCalledWith(true);
  expect(stopTracking).not.toHaveBeenCalled();
  expect(currentPopup()).toMatchObject({ kind: 'success', title: 'Araç kaldırıldı' });
});

it('stops tracking when the last car goes', () => {
  garage = [{ id: 1 }];
  askToRemoveCar(1, 'Golf', removed);
  confirm();
  expect(removed).toHaveBeenCalledWith(false);
  expect(stopTracking).toHaveBeenCalledOnce();
  expect(currentPopup()).toMatchObject({ kind: 'success', title: 'Araç kaldırıldı' });
});

it('keeps the car of the trip in progress and says why', () => {
  riding = 1;
  askToRemoveCar(1, 'Golf', removed);
  confirm();
  expect(garage).toHaveLength(2);
  expect(removed).not.toHaveBeenCalled();
  expect(alert).toHaveBeenCalledOnce();
  expect(currentPopup()).toMatchObject({ kind: 'warning', title: 'Araç şimdi kaldırılamaz' });
});

it('says that tracking could not be stopped after the last car', async () => {
  garage = [{ id: 1 }];
  stopTracking.mockRejectedValueOnce(new Error('busy'));
  askToRemoveCar(1, 'Golf', removed);
  confirm();
  await vi.waitFor(() =>
    expect(currentPopup()).toMatchObject({ kind: 'error', title: 'Takip durdurulamadı' }),
  );
});

it('says that the car was not removed when storage fails', () => {
  broken = true;
  vi.spyOn(console, 'error').mockImplementationOnce(() => {});
  askToRemoveCar(1, 'Golf', removed);
  confirm();
  expect(removed).not.toHaveBeenCalled();
  expect(currentPopup()).toMatchObject({ kind: 'error', title: 'Araç kaldırılamadı' });
});
