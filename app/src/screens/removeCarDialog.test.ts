import { beforeEach, expect, it, vi } from 'vitest';

type Button = { text: string; onPress?: () => void };
const alert = vi.fn((_title: string, _text?: string, _buttons?: Button[]) => {});
vi.mock('react-native', () => ({ Alert: { alert } }));
let garage: { id: number }[];
let riding: number | null;
vi.mock('../db/fleet', () => ({
  cars: () => garage,
  removeCar: (id: number) => {
    if (riding === id) return false;
    garage = garage.filter((car) => car.id !== id);
    return true;
  },
}));
const stopTracking = vi.fn(async () => {});
vi.mock('../tracking/tracker', () => ({ stopTracking }));
const { askToRemoveCar } = await import('./removeCarDialog');

const removed = vi.fn();
const confirm = () => alert.mock.lastCall![2]![1]!.onPress!();
beforeEach(() => {
  vi.clearAllMocks();
  garage = [{ id: 1 }, { id: 2 }];
  riding = null;
});

it('removes only after the driver confirms, and keeps tracking for the other car', () => {
  askToRemoveCar(1, 'Golf', removed);
  expect(garage).toHaveLength(2);
  confirm();
  expect(garage).toEqual([{ id: 2 }]);
  expect(removed).toHaveBeenCalledWith(true);
  expect(stopTracking).not.toHaveBeenCalled();
});

it('stops tracking when the last car goes', () => {
  garage = [{ id: 1 }];
  askToRemoveCar(1, 'Golf', removed);
  confirm();
  expect(removed).toHaveBeenCalledWith(false);
  expect(stopTracking).toHaveBeenCalledOnce();
});

it('keeps the car of the trip in progress and says why', () => {
  riding = 1;
  askToRemoveCar(1, 'Golf', removed);
  confirm();
  expect(garage).toHaveLength(2);
  expect(removed).not.toHaveBeenCalled();
  expect(alert.mock.lastCall![0]).toBe('Araç şimdi kaldırılamaz');
});
