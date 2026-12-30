import { distanceKm, type Position } from '../tracking/trip';

/** Where and when a trip began and ended, whichever car it was. */
export type TripEnds = { startedAt: number; endedAt: number; first: Position; last: Position };

export type PlaceKind = 'home' | 'work' | 'school' | 'station' | 'other';
/** A place the driver has named. Only 'other' has a name of its own. */
export type SavedPlace = Position & {
  id: number;
  kind: PlaceKind;
  name: string | null;
  /** What the driver chose for a name of their own, see placeIcon.ts. */
  icon?: string | null;
  /** 1 for one that the app saved by itself. */
  auto?: number;
};

/** A place the driver often parks at, with what it seems to be. */
export type Suggestion = Position & { guess: PlaceKind; visits: number };

// Starting values, to be tuned with real drives.
/** A trip's end is its last point at rolling speed, so the same parking space differs a little. */
export const AT_PLACE_M = 200;
/** iOS can wake the app this far into a drive. From further away, a drive in between is missing. */
const LATE_START_KM = 2;
const HOUR = 3_600_000;
const NIGHTS_AT_HOME = 2;
const DAYS_AT_WORK = 3;
const DAYS_ELSEWHERE = 4;
const LONG_ENOUGH_MS = 3 * HOUR;
const SCHOOL_ENDS = 16; // o'clock

/** `until` is null when it isn't known, because a drive is missing. */
type Stay = Position & { since: number; until: number | null };

export const isAt = (a: Position, b: Position) => distanceKm(a, b) * 1000 <= AT_PLACE_M;

/** The trips in order of time. */
export const inOrder = (trips: readonly TripEnds[]) =>
  [...trips].sort((a, b) => a.startedAt - b.startedAt);

/**
 * Where the trip after another one really began: where the phone was left standing, as the first
 * recorded point can be far into the drive.
 */
export function beginning(trip: TripEnds, before: TripEnds | undefined): Position {
  return before && distanceKm(before.last, trip.first) <= LATE_START_KM ? before.last : trip.first;
}

function stays(trips: readonly TripEnds[], now: number): Stay[] {
  return inOrder(trips).map(({ endedAt, last }, i, all) => {
    const next = all[i + 1];
    const seen = !next || beginning(next, all[i]) === last;
    return { ...last, since: endedAt, until: next ? (seen ? next.startedAt : null) : now };
  });
}

/** Stays at the same place together, each group around the middle of its stays. */
function together(all: readonly Stay[]) {
  const groups: { middle: Position; stays: Stay[] }[] = [];
  for (const stay of all) {
    const nearest = groups
      .filter(({ middle }) => isAt(middle, stay))
      .sort((a, b) => distanceKm(a.middle, stay) - distanceKm(b.middle, stay))[0];
    if (!nearest) {
      groups.push({ middle: stay, stays: [stay] });
      continue;
    }
    nearest.stays.push(stay);
    const mean = (of: keyof Position) =>
      nearest.stays.reduce((sum, one) => sum + one[of], 0) / nearest.stays.length;
    nearest.middle = { latitude: mean('latitude'), longitude: mean('longitude') };
  }
  return groups;
}

/** Whether the car stood there at 3 o'clock in some night. */
function overnight({ since, until }: Stay): boolean {
  if (until === null) return false;
  const three = new Date(since);
  three.setHours(3, 0, 0, 0);
  if (three.getTime() < since) three.setDate(three.getDate() + 1);
  return three.getTime() <= until;
}

/** A weekday's stay of some hours that began in the morning and ended the same day. */
function workday({ since, until }: Stay): boolean {
  if (until === null || until - since < LONG_ENOUGH_MS) return false;
  const [from, to] = [new Date(since), new Date(until)];
  const weekday = from.getDay() >= 1 && from.getDay() <= 5;
  const morning = from.getHours() >= 6 && from.getHours() < 11;
  return weekday && morning && from.toDateString() === to.toDateString();
}

const daysOf = (some: readonly Stay[]) =>
  new Set(some.map(({ since }) => new Date(since).toDateString())).size;

/** What a place seems to be, or null while it was visited too little to say. */
function guess(at: readonly Stay[]): PlaceKind | null {
  if (daysOf(at.filter(overnight)) >= NIGHTS_AT_HOME) return 'home';
  const workdays = at.filter(workday);
  if (daysOf(workdays) >= DAYS_AT_WORK) {
    const early = workdays.filter(({ until }) => new Date(until!).getHours() < SCHOOL_ENDS);
    return early.length * 2 > workdays.length ? 'school' : 'work';
  }
  return daysOf(at) >= DAYS_ELSEWHERE ? 'other' : null;
}

/**
 * The places to ask the driver about, the most visited first. Not those already named or refused.
 * Only one can be home: the one with the most visits, and none once home is named.
 */
export function suggestions(
  trips: readonly TripEnds[],
  known: { saved: readonly SavedPlace[]; refused: readonly Position[] },
  now: number,
): Suggestion[] {
  let home = known.saved.some(({ kind }) => kind === 'home');
  return together(stays(trips, now))
    .filter(({ middle }) => ![...known.saved, ...known.refused].some((one) => isAt(one, middle)))
    .sort((a, b) => b.stays.length - a.stays.length)
    .flatMap(({ middle, stays: at }) => {
      let kind = guess(at);
      if (!kind) return [];
      if (kind === 'home') {
        if (home) kind = 'other';
        home = true;
      }
      const { latitude, longitude } = middle;
      return [{ latitude, longitude, guess: kind, visits: at.length }];
    });
}

// Saving without asking takes more than a guess does.
const FEW_NIGHTS = 2; // enough while no other place was slept at
const SURE_NIGHTS = 3;
const SURE_WORKDAYS = 5;
const MOST_OF = 0.8;
const SCHOOL_IS_OUT = 15; // o'clock: before it, hardly any office closes
const WORK_ENDS = 17;

/** Twice as much as at any other place, counting `least` or more. */
function clearWinner<T>(all: readonly T[], count: (one: T) => number, least: number): T | null {
  const [first, second] = [...all].sort((a, b) => count(b) - count(a));
  if (!first || count(first) < least) return null;
  return second && count(first) < 2 * count(second) ? null : first;
}

/**
 * The home, work and school that are certain enough to save without asking. Between school and work
 * only the time of leaving decides, so in between it stays a question. A stay counts once the next
 * drive began there: the car may have left in a drive that wasn't recorded.
 */
export function certainPlaces(
  trips: readonly TripEnds[],
  now: number,
): (Position & { kind: 'home' | 'work' | 'school' })[] {
  const groups = together(stays(trips, now).slice(0, -1)).map(({ middle, stays: at }) => {
    const workdays = at.filter(workday);
    const leaving = (fits: (hour: number) => boolean) => {
      const days = daysOf(workdays.filter(({ until }) => fits(new Date(until!).getHours())));
      return days >= MOST_OF * daysOf(workdays) ? daysOf(workdays) : 0;
    };
    return {
      place: { latitude: middle.latitude, longitude: middle.longitude },
      nights: daysOf(at.filter(overnight)),
      school: leaving((hour) => hour < SCHOOL_IS_OUT),
      work: leaving((hour) => hour >= WORK_ENDS),
    };
  });
  const slept = groups.filter(({ nights }) => nights > 0).length;
  const home = clearWinner(groups, ({ nights }) => nights, slept === 1 ? FEW_NIGHTS : SURE_NIGHTS);
  const others = groups.filter((group) => group !== home && !group.nights);
  const work = clearWinner(others, (group) => group.work, SURE_WORKDAYS);
  const school = clearWinner(others, (group) => group.school, SURE_WORKDAYS);
  return [
    ...(home ? [{ ...home.place, kind: 'home' as const }] : []),
    ...(work ? [{ ...work.place, kind: 'work' as const }] : []),
    ...(school ? [{ ...school.place, kind: 'school' as const }] : []),
  ];
}

/**
 * What to change in the saved places: which to add, and which of the app's own to take back because
 * another place has clearly become that one. What the driver named, refused or deleted always stands.
 */
export function autoChanges(
  certain: ReturnType<typeof certainPlaces>,
  known: { saved: readonly SavedPlace[]; refused: readonly Position[] },
) {
  const add: typeof certain = [];
  const remove: number[] = [];
  for (const place of certain) {
    const same = known.saved.filter(({ kind }) => kind === place.kind);
    if (same.some(({ auto }) => !auto)) continue;
    if ([...known.saved, ...known.refused].some((one) => isAt(one, place))) continue;
    add.push(place);
    remove.push(...same.map(({ id }) => id));
  }
  return { add, remove };
}

/** The named place that a point is at, the nearest one when there are two. */
export function savedPlaceAt(point: Position, saved: readonly SavedPlace[]): SavedPlace | null {
  let nearest: SavedPlace | null = null;
  for (const place of saved) {
    if (!isAt(point, place)) continue;
    if (!nearest || distanceKm(point, place) < distanceKm(point, nearest)) nearest = place;
  }
  return nearest;
}
