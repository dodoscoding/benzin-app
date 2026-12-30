import { distanceKm, type Position } from '../tracking/trip';
import type { Halt, VisitedPlace } from './tiles';
import type { PlaceKind, SavedPlace, Suggestion } from './visits';

/** What the page was opened for. */
export type OpenPlace =
  | { how: 'change'; place: VisitedPlace }
  | { how: 'confirm'; place: Suggestion }
  | { how: 'add'; stops: readonly Halt[] };

/** The part of the world on a map. */
export type Area = Position & { latitudeDelta: number; longitudeDelta: number };

/** Cyprus, where nothing says better. */
const ISLAND: Area = {
  latitude: 35.12,
  longitude: 33.4,
  latitudeDelta: 1.7,
  longitudeDelta: 2.2,
};
/** Some streets around a place. */
const CLOSE_DEGREES = 0.005;
/** With more than this on the map, a finger's width is further than a place is large. */
const FAR_DEGREES = 0.05;
/** The map rounds where it stands. */
const STILL_M = 5;

export const around = ({ latitude, longitude }: Position): Area => ({
  latitude,
  longitude,
  latitudeDelta: CLOSE_DEGREES,
  longitudeDelta: CLOSE_DEGREES,
});

/** Where the map opens. For a new place that is where the car stood last. */
export function firstArea(open: OpenPlace): Area {
  const at = open.how === 'add' ? open.stops[0] : open.place;
  return at ? around(at) : ISLAND;
}

/** Whether the map was moved, and didn't only settle. */
export const wasMoved = (from: Position, to: Position) => distanceKm(from, to) * 1000 > STILL_M;

export const isTooFar = ({ latitudeDelta }: Area) => latitudeDelta > FAR_DEGREES;

/** Whether saving would move home here from another place: there is only one. */
export const movesHome = (
  kind: PlaceKind | null,
  saved: readonly SavedPlace[],
  changing: number | undefined,
) => kind === 'home' && saved.some((one) => one.kind === 'home' && one.id !== changing);
