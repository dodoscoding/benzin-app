import { beforeEach, expect, it, vi } from 'vitest';

let active = 1;
vi.mock('../db/fleet', () => ({ fleet: () => ({ active }) }));
const add = vi.fn((): string | null => null);
vi.mock('../db/history', () => ({
  levelReadings: { add },
  readHistory: () => ({ car: { tankLitres: 50 }, levelReadings: [] }),
}));
const saveTyres = vi.fn();
vi.mock('../weather/tyreStore', () => ({ readTyres: () => ({}), saveTyres }));
const { takeCarData } = await import('./read');

const fuel = { time: 1000, litres: 30 };
const tyres = {
  time: 1000,
  pressures: { frontLeft: 2.3, frontRight: 2.3, rearLeft: 2.1, rearRight: 2.1 },
};
const full = () => {
  throw new Error('disk full');
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'error').mockImplementation(() => {});
  active = 1;
});

it('tells a fill level that storage refuses as not saved, and still takes the tyres', () => {
  add.mockImplementationOnce(full);
  expect(takeCarData({ fuel, tyres }, 1)).toMatchObject({ failed: true, saved: 'tyres' });
  expect(console.error).toHaveBeenCalledOnce();
});

it('tells tyres that storage refuses as not saved', () => {
  saveTyres.mockImplementationOnce(full);
  expect(takeCarData({ fuel: null, tyres }, 1)).toMatchObject({
    note: 'Kaydedilemedi.',
    failed: true,
  });
});

it('saves nothing once another car is active', () => {
  active = 2;
  expect(takeCarData({ fuel, tyres }, 1)).toMatchObject({ otherCar: true });
  expect(add).not.toHaveBeenCalled();
  expect(saveTyres).not.toHaveBeenCalled();
});
