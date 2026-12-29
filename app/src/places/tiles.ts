import type { Position } from '../tracking/trip';
import { t } from '../i18n';
import {
  inOrder,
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
  const order: PlaceKind[] = ['home', 'work', 'school', 'other'];
  return {
    named: known.saved
      .map((place) => ({ ...place, visits: visits.get(place.id) ?? 0 }))
      .sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind) || a.id - b.id),
    suggested: suggestions(trips, known, now),
  };
}

const MOST_STOPS = 6;

/** Where the driver parked last, each place once and none that is named: to choose a new one from. */
export function recentStops(
  trips: readonly TripEnds[],
  saved: readonly SavedPlace[],
): (Position & { at: number })[] {
  const stops: (SavedPlace & { at: number })[] = [];
  for (const { last, endedAt } of inOrder(trips).reverse()) {
    if (savedPlaceAt(last, saved) || savedPlaceAt(last, stops)) continue;
    stops.push({ ...last, at: endedAt, id: endedAt, kind: 'other', name: null });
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
