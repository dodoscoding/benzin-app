import { expect, it } from 'vitest';
import type { Drive } from '../screens/trips';
import { driveCard } from './driveCard';

const START = new Date(2026, 11, 29, 16, 40).getTime();
const drive = (changes: Partial<Drive> = {}): Drive => ({
  id: null,
  startedAt: START,
  endedAt: START + 35 * 60_000,
  distanceKm: 32.24,
  averageMovingKmh: 60,
  fuelLitres: 2.46,
  excluded: false,
  ...changes,
});

it('shows the trip in progress and where it began', () => {
  expect(
    driveCard([drive({ id: 3 }), drive()], () => ({
      name: 'Ev',
      icon: 'home',
    })),
  ).toEqual({
    tripKm: '32,2',
    tripSince: String(START / 1000),
    tripTime: '35 dk',
    tripFuel: '2,5',
    tripFrom: 'Ev',
    tripIcon: 'home',
    tripLeft: 'çıkış 16:40',
  });
});

it('leaves out a start without a name, and the decimal from 100 km on', () => {
  expect(driveCard([drive({ distanceKm: 99.96 })])).toMatchObject({
    tripKm: '100',
    tripFrom: '',
  });
  expect(driveCard([drive({ distanceKm: 99.94 })]).tripKm).toBe('99,9');
});

it('is empty without a trip in progress', () => {
  for (const trips of [[], [drive({ id: 3 })], [drive({ excluded: true })]])
    expect(Object.values(driveCard(trips)).join('')).toBe('');
});
