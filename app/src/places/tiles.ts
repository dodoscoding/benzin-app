import type { Position } from '../tracking/trip';
import { t } from '../i18n';
import {
  savedPlaceAt,
  suggestions,
  type PlaceKind,
  type SavedPlace,
  type Suggestion,
  type TripEnds,
} from './visits';

/** A named place with how often the driver parked there. */
export type VisitedPlace = SavedPlace & { visits: number };

/** What the row of places shows: the named ones, then those the driver may want to name. */
export function placeTiles(
  trips: readonly TripEnds[],
  known: { saved: readonly SavedPlace[]; refused: readonly Position[] },
  now: number,
): { named: VisitedPlace[]; suggested: Suggestion[] } {
  const visits = new Map<number, number>();
  for (const { last } of trips) {
    const id = savedPlaceAt(last, known.saved)?.id;
    if (id !== undefined) visits.set(id, (visits.get(id) ?? 0) + 1);
  }
  const order: PlaceKind[] = ['home', 'work', 'school', 'station', 'other'];
  return {
    named: known.saved
      .map((place) => ({ ...place, visits: visits.get(place.id) ?? 0 }))
      .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.id - b.id),
    suggested: suggestions(trips, known, now),
  };
}

const MOST_STOPS = 6;

/** Where the car stood, and since when. */
export type Halt = Position & { at: number };

/**
 * Where the car stood last, at the end of a trip or during one, each place once and none that is
 * named: to choose a new one from.
 */
export function recentStops(
  trips: readonly TripEnds[],
  saved: readonly SavedPlace[],
  halts: readonly Halt[] = [],
): Halt[] {
  const all = [...trips.map(({ last, endedAt }) => ({ ...last, at: endedAt })), ...halts];
  const stops: (SavedPlace & { at: number })[] = [];
  for (const halt of all.sort((a, b) => b.at - a.at)) {
    if (savedPlaceAt(halt, saved) || savedPlaceAt(halt, stops)) continue;
    stops.push({ ...halt, id: halt.at, kind: 'other', name: null });
    if (stops.length === MOST_STOPS) break;
  }
  return stops.map(({ latitude, longitude, at }) => ({ latitude, longitude, at }));
}

/** The short question on a suggestion's tile. */
export function shortQuestion(guess: PlaceKind): string {
  if (guess === 'home') return t('Ev mi?');
  if (guess === 'work') return t('İş mi?');
  if (guess === 'school') return t('Okul mu?');
  return t('Neresi?');
}

export function question(guess: PlaceKind): string {
  if (guess === 'home') return t('Burası evin mi?');
  if (guess === 'work') return t('Burası iş yerin mi?');
  if (guess === 'school') return t('Burası okulun mu?');
  return t('Burası neresi?');
}
