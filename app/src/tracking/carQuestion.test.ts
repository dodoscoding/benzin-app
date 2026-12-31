import { beforeEach, expect, it, vi } from 'vitest';
import { followCarQuestions } from './carQuestion';

type Waiting = { id: number; carId: number; startedAt: number; distanceKm: number };
const mock = vi.hoisted(() => ({
  waiting: [] as Waiting[],
  last: undefined as Waiting | undefined,
  changed: () => {},
  ask: vi.fn(),
  answered: vi.fn(),
  note: vi.fn(),
}));
vi.mock('../db/fleet', () => ({
  cars: () => [{ id: 3, name: 'BMW' }],
  pending: () => mock.waiting,
  lastGuessed: () => mock.last,
}));
vi.mock('../db/changes', () => ({
  subscribe: (listener: () => void) => (mock.changed = listener),
}));
vi.mock('../screens/trips', () => ({ number: (value: number) => value.toFixed(1) }));
vi.mock('../stations/notifications', () => ({
  askWhichCar: mock.ask,
  carQuestionAnswered: mock.answered,
}));
vi.mock('./trackingLog', () => ({ note: mock.note }));

const guessed = { id: 8, carId: 3, startedAt: 1, distanceKm: 1.231 };

beforeEach(() => {
  mock.waiting = [];
  mock.last = undefined;
  vi.clearAllMocks();
});

it('asks about a trip whose car was guessed, and about no other', () => {
  const saved = followCarQuestions();
  mock.waiting = [guessed]; // an older one still waits
  saved();
  expect(mock.ask).not.toHaveBeenCalled();
  mock.last = guessed;
  saved();
  expect(mock.ask.mock.calls).toEqual([[{ km: '1.2', car: 'BMW' }]]);
  expect(mock.note).toHaveBeenCalledWith('carUnknown');
});

it('takes the notification away once every trip has its car, also one from an earlier launch', () => {
  mock.waiting = [guessed];
  const saved = followCarQuestions();
  mock.changed();
  expect(mock.answered).not.toHaveBeenCalled();
  mock.waiting = [];
  mock.changed();
  mock.changed();
  expect(mock.answered).toHaveBeenCalledTimes(1);
  mock.waiting = [guessed];
  mock.last = guessed;
  saved();
  mock.waiting = [];
  mock.changed();
  expect(mock.answered).toHaveBeenCalledTimes(2);
});
