import { expect, it, vi } from 'vitest';
import { publish } from './publish';

const mocks = vi.hoisted(() => ({
  current: vi.fn(),
  start: vi.fn(),
  getInstances: vi.fn(),
  updateSnapshot: vi.fn(),
  app: { currentState: 'active' },
}));
vi.mock('react-native', () => ({ AppState: mocks.app }));
vi.mock('expo-sqlite/kv-store', () => ({ default: { getItemSync: () => 'file:///car.png' } }));
vi.mock('../tracking/store', () => ({
  vehicleTrips: () => ({ count: 1, last: { distanceKm: 7.8, averageMovingKmh: 35 } }),
}));
vi.mock('../vehicle', () => ({
  audioRoute: { current: mocks.current },
  paired: (value: unknown) => value,
  selected: () => ({ id: 'volkswagen-golf-2017' }),
  photoKey: () => 'photo',
}));
vi.mock('./FuelWidget', () => ({ default: mocks, drive: mocks }));

it('starts one foreground card, updates it and ends it on disconnect', async () => {
  mocks.current.mockReturnValue({ id: 'volkswagen-golf-2017' });
  mocks.getInstances.mockReturnValue([]);
  mocks.app.currentState = 'background';
  await publish();
  expect(mocks.start).not.toHaveBeenCalled();
  mocks.app.currentState = 'active';
  await publish();
  expect(mocks.start).toHaveBeenCalledWith(
    expect.objectContaining({ photo: 'file:///car.png', km: '7,8 km', connected: true }),
  );
  const active = { update: vi.fn(), end: vi.fn() };
  mocks.getInstances.mockReturnValue([active]);
  await publish();
  expect(active.update).toHaveBeenCalledOnce();
  expect(mocks.start).toHaveBeenCalledOnce();
  mocks.current.mockReturnValue(null);
  await publish();
  expect(active.end).toHaveBeenCalledWith('immediate');
  expect(mocks.updateSnapshot).toHaveBeenLastCalledWith(
    expect.objectContaining({ connected: false }),
  );
});
