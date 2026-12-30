import { nameOf } from '../places/names';
import { placeIcon } from '../places/placeIcon';
import { savedPlaces } from '../places/store';
import { beginning, savedPlaceAt } from '../places/visits';
import { placeName } from '../screens/places';
import type { Drive } from '../screens/trips';
import { readRoute, tripStore } from '../tracking/store';

/** Only the driver's own places have an icon. */
export type StartPlace = { name: string; icon?: string };

/** Where the trip in progress began: one of the driver's own places, or else the town. */
export function startPlace(trip: Drive): StartPlace | null {
  const [first] = readRoute(trip);
  if (!first) return null;
  const { startedAt, endedAt } = trip;
  const parked = tripStore.parked();
  const from = beginning(
    { startedAt, endedAt, first, last: first },
    parked ? { startedAt, endedAt, first: parked, last: parked } : undefined,
  );
  const own = savedPlaceAt(from, savedPlaces());
  if (own) return { name: nameOf(own), icon: placeIcon(own.kind, own.icon) };
  const name = placeName(from);
  return name ? { name } : null;
}
