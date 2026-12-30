import { describe, expect, it } from 'vitest';
import type { Position } from '../tracking/trip';
import { autoChanges, beginning, certainPlaces, savedPlaceAt, suggestions, type SavedPlace, type TripEnds } from './visits';

const M = 1 / 111_195;
/** Metres to the north of a made-up origin. */
const north = (metres: number): Position => ({ latitude: 35 + metres * M, longitude: 33 });
const HOME = north(0);
const CAMPUS = north(8000);
const GYM = north(20_000);

/** 7 December 2026 is a Monday. */
const at = (day: number, hour: number, minute = 0) =>
  new Date(2026, 11, day, hour, minute).getTime();
const drive = (from: Position, to: Position, startedAt: number): TripEnds => ({
  startedAt,
  endedAt: startedAt + 20 * 60_000,
  first: from,
  last: to,
});
/** There in the morning and home again. */
const day = (date: number, to: Position, leave = 14, wobble = 0) => [
  drive(HOME, north((to.latitude - 35) / M + wobble), at(date, 8)),
  drive(to, north(-wobble), at(date, leave)),
];
const nothing = { saved: [], refused: [] };
const saved = (place: Position, kind: SavedPlace['kind'], id = 1): SavedPlace => ({
  ...place,
  id,
  kind,
  name: null,
});
const guesses = (trips: TripEnds[], known = nothing as Parameters<typeof suggestions>[1]) =>
  suggestions(trips, known, at(20, 12)).map(({ guess }) => guess);

describe('suggestions', () => {
  const week = [day(7, CAMPUS, 14, 60), day(8, CAMPUS, 13, -60), day(9, CAMPUS, 15)].flat();

  it('takes where the car stands at night for home, and mornings until the afternoon for school', () => {
    const found = suggestions(week, nothing, at(10, 7));
    expect(found.map(({ guess, visits }) => [guess, visits])).toEqual([
      ['school', 3],
      ['home', 3],
    ]);
    expect(found[0].latitude).toBeCloseTo(CAMPUS.latitude, 3);
  });
  it('takes a day that ends later for work', () => {
    const late = [day(7, CAMPUS, 18), day(8, CAMPUS, 17), day(9, CAMPUS, 18)].flat();
    expect(guesses(late)).toContain('work');
  });
  it('says nothing after a single day', () => {
    expect(suggestions(day(7, CAMPUS), nothing, at(7, 20))).toEqual([]);
  });
  it('does not take weekends for school', () => {
    // Saturday and Sunday, twice.
    const weekends = [5, 6, 12].flatMap((date) => day(date, CAMPUS));
    expect(guesses(weekends)).toEqual(['home']);
  });
  it('asks about another place after four days', () => {
    const evenings = [7, 8, 9, 10].flatMap((date) => [
      drive(HOME, GYM, at(date, 19)),
      drive(GYM, HOME, at(date, 20)),
    ]);
    expect(guesses(evenings).sort()).toEqual(['home', 'other']);
    expect(guesses(evenings.slice(0, 6))).toEqual(['home']);
  });
  it('does not ask again about a place that is named or refused', () => {
    expect(guesses(week, { saved: [saved(HOME, 'home')], refused: [north(8050)] })).toEqual([]);
  });
  it('knows only one home', () => {
    const elsewhere = [saved(north(50_000), 'home')];
    expect(guesses(week, { saved: elsewhere, refused: [] })).toEqual(['school', 'other']);
  });
  it('does not count a night when a drive in between is missing', () => {
    const lost = [7, 8, 9].map((date) => drive(GYM, HOME, at(date, 21)));
    // Each next drive begins 20 km away, so nobody knows how long the car stood at home.
    expect(suggestions(lost, nothing, at(9, 22))).toEqual([]);
  });
});

describe('certainPlaces', () => {
  const kinds = (trips: TripEnds[]) => certainPlaces(trips, at(28, 12)).map(({ kind }) => kind);
  const days = (dates: number[], to: Position, leave: number) =>
    dates.flatMap((date) => day(date, to, leave));

  it('is sure of home after two nights when the car slept nowhere else', () => {
    // The third trip out shows that the car was still there on both mornings.
    const trips = [...days([7, 8], GYM, 12), drive(HOME, GYM, at(9, 8))];
    const [home, ...rest] = certainPlaces(trips, at(9, 12));
    expect([home.kind, rest]).toEqual(['home', []]);
    expect(home.latitude).toBeCloseTo(HOME.latitude, 5);
  });
  it('is not sure after one night, nor of a night that no later drive confirms', () => {
    expect(kinds([...day(7, GYM), drive(HOME, GYM, at(8, 8))])).toEqual([]);
    expect(kinds(days([7, 8], GYM, 12))).toEqual([]);
  });
  it('does not take one long stay, as at an airport, for home', () => {
    expect(kinds([drive(HOME, GYM, at(7, 8)), drive(GYM, HOME, at(14, 8))])).toEqual([]);
  });
  it('is not sure between two places the car sleeps at', () => {
    const night = (date: number, to: Position) => [
      drive(CAMPUS, to, at(date, 20)),
      drive(to, CAMPUS, at(date + 1, 7)),
    ];
    const two = [night(7, HOME), night(8, HOME), night(9, GYM), night(10, GYM), night(11, HOME)];
    expect(kinds(two.flat())).toEqual([]);
    const oneTrip = [night(7, HOME), night(8, HOME), night(9, HOME), night(10, GYM)];
    expect(certainPlaces(oneTrip.flat(), at(28, 12))).toEqual([
      expect.objectContaining({ kind: 'home', latitude: HOME.latitude }),
    ]);
    // Two nights at home and one away are too few.
    expect(kinds([night(7, HOME), night(8, HOME), night(9, GYM)].flat())).toEqual([]);
  });
  it('tells school from work by when the car leaves, and is unsure in between', () => {
    const week = [7, 8, 9, 10, 11];
    expect(kinds(days(week, CAMPUS, 13))).toEqual(['home', 'school']);
    expect(kinds(days(week, CAMPUS, 18))).toEqual(['home', 'work']);
    expect(kinds(days(week, CAMPUS, 16))).toEqual(['home']);
    expect(kinds(days(week.slice(1), CAMPUS, 13))).toEqual(['home']);
  });
});

describe('autoChanges', () => {
  const found = [{ ...HOME, kind: 'home' as const }];
  const auto = (place: Position) => ({ ...saved(place, 'home', 7), auto: 1 });
  it('adds what is certain', () => {
    expect(autoChanges(found, nothing)).toEqual({ add: found, remove: [] });
  });
  it.each([
    ['the driver named a home elsewhere', { saved: [saved(GYM, 'home')], refused: [] }],
    ['the driver named this place otherwise', { saved: [saved(HOME, 'work')], refused: [] }],
    ['the driver deleted or refused it', { saved: [], refused: [north(100)] }],
    ['it is saved already', { saved: [auto(north(100))], refused: [] }],
  ])('changes nothing when %s', (_, known) => {
    expect(autoChanges(found, known)).toEqual({ add: [], remove: [] });
  });
  it('moves a home that the app itself had saved', () => {
    expect(autoChanges(found, { saved: [auto(GYM)], refused: [] })).toEqual({
      add: found,
      remove: [7],
    });
  });
});

describe('beginning', () => {
  const home = drive(CAMPUS, HOME, at(7, 14));
  it('is where the car was parked when the recording began late', () => {
    expect(beginning(drive(north(1500), CAMPUS, at(8, 8)), home)).toBe(HOME);
  });
  it('is the first point when that is too far away, or the first trip', () => {
    expect(beginning(drive(GYM, CAMPUS, at(8, 8)), home)).toBe(GYM);
    expect(beginning(drive(GYM, CAMPUS, at(8, 8)), undefined)).toBe(GYM);
  });
});

describe('savedPlaceAt', () => {
  const places = [saved(HOME, 'home'), saved(north(300), 'school', 2)];
  it('finds the nearest named place', () => {
    expect(savedPlaceAt(north(130), places)?.kind).toBe('home');
    expect(savedPlaceAt(north(170), places)?.kind).toBe('school');
  });
  it('finds none further away', () => {
    expect(savedPlaceAt(north(-201), places)).toBeNull();
  });
});
