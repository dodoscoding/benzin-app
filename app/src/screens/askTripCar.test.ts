import { beforeEach, expect, it, vi } from 'vitest';

type Button = { text: string; onPress?: () => void };
const alert = vi.fn((_title: string, _text?: string, _buttons?: Button[]) => {});
vi.mock('react-native', () => ({ Alert: { alert } }));
const assignTrip = vi.fn();
vi.mock('../db/fleet', () => ({
  cars: () => [
    { id: 2, name: 'C 180' },
    { id: 3, name: 'BMW' },
    { id: 6, name: 'Mazda' },
  ],
  assignTrip,
  carOfTrip: (trip: number) => (trip === 8 ? 3 : 0),
}));
const [tripMoved, tripNotMoved] = [vi.fn(), vi.fn()];
vi.mock('../popup/results', () => ({ tripMoved, tripNotMoved }));
const { askTripCar } = await import('./askTripCar');

const buttons = () => alert.mock.lastCall![2]!;
beforeEach(() => vi.clearAllMocks());

it('offers the other cars and moves the trip only once one is chosen', () => {
  askTripCar(8);
  expect(buttons().map(({ text }) => text)).toEqual(['C 180', 'Mazda', 'Vazgeç']);
  expect(assignTrip).not.toHaveBeenCalled();
  buttons()[0].onPress!();
  expect(assignTrip.mock.calls).toEqual([[8, 2]]);
  expect(tripMoved).toHaveBeenCalledWith('C 180');
});

it('offers every car for a trip without one', () => {
  askTripCar(9);
  expect(buttons().map(({ text }) => text)).toEqual(['C 180', 'BMW', 'Mazda', 'Vazgeç']);
});

it('says so when the trip could not be moved', () => {
  vi.spyOn(console, 'error').mockImplementationOnce(() => {});
  assignTrip.mockImplementationOnce(() => {
    throw new Error('database');
  });
  askTripCar(8);
  buttons()[1].onPress!();
  expect(tripNotMoved).toHaveBeenCalledOnce();
  expect(tripMoved).not.toHaveBeenCalled();
});
