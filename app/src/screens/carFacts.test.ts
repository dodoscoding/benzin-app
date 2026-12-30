import { beforeEach, expect, it, vi } from 'vitest';
import { sampleHistory } from '../fuel/sampleHistory';
import type { SavedHistory } from '../db/history';

const loadHistory = vi.fn<(id: number) => SavedHistory | null>();
const readHistory = vi.fn<() => SavedHistory | null>();
vi.mock('../db/history', () => ({ loadHistory, readHistory }));
vi.mock('../db/fleet', () => ({ fleet: () => ({ active: 1 }) }));

const { changed } = await import('../db/changes');
const { carFacts } = await import('./carFacts');
const history = (levels: SavedHistory['levelReadings']): SavedHistory => ({
  ...(sampleHistory('new') as SavedHistory),
  levelReadings: levels,
});

beforeEach(() => {
  vi.clearAllMocks();
  changed();
});

it('gives the range and the fuel of a car that is not on the main screen', () => {
  loadHistory.mockReturnValue(history([{ id: 1, time: 1000, level: 0.5 }]));
  expect(carFacts(2)).toMatchObject({ litres: '25,0', percent: '%50', level: 0.5, low: false });
  expect(Number(carFacts(2)?.km)).toBeGreaterThan(250);
  expect(loadHistory).toHaveBeenCalledWith(2);
  expect(readHistory).not.toHaveBeenCalled();
});

it('says nothing about a fuel level that is unknown', () => {
  readHistory.mockReturnValue(history([]));
  expect(carFacts(1)).toBeNull();
});

it('reads a car again only after a change', () => {
  loadHistory.mockReturnValue(history([{ id: 1, time: 1000, level: 0.5 }]));
  carFacts(2);
  carFacts(2);
  expect(loadHistory).toHaveBeenCalledTimes(1);
  loadHistory.mockReturnValue(history([{ id: 2, time: 1000, level: 0.1 }]));
  changed();
  expect(carFacts(2)).toMatchObject({ percent: '%10', low: true });
});
