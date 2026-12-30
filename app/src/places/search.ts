import { placeSearch, type FoundPlace } from '../../modules/place-search';
import { distanceKm, type Position } from '../tracking/trip';

/** Without it, as in a build from before it, the page shows no search. */
export const canSearch = !!placeSearch;

/** As wide as Cyprus. Apple also shows what lies further away when nothing fits here. */
const AREA_DEGREES = 2;
const MOST = 8;
/** Apple can list the same place more than once. */
const SAME_KM = 0.02;

/** Roughly where the map is: enough to look on the same island, and it doesn't tell where home is. */
export const searchArea = ({ latitude, longitude }: Position): Position => ({
  latitude: Math.round(latitude),
  longitude: Math.round(longitude),
});

/** What Apple found, each place once, and an address that doesn't repeat the name. */
export function foundPlaces(found: readonly FoundPlace[]): FoundPlace[] {
  const places: FoundPlace[] = [];
  for (const { name, address, ...at } of found) {
    if (places.some((one) => one.name === name && distanceKm(one, at) < SAME_KM)) continue;
    const rest = address.startsWith(name) ? address.slice(name.length) : address;
    places.push({
      ...at,
      name: name || address,
      address: name ? rest.replace(/^[,\s]+/, '') : '',
    });
  }
  return places.slice(0, MOST);
}

/** Only ever on the driver's own tap, as the text goes to Apple. Rejects without a connection. */
export async function searchPlaces(text: string, near: Position): Promise<FoundPlace[]> {
  const wanted = text.trim();
  if (!wanted || !placeSearch) return [];
  const { latitude, longitude } = searchArea(near);
  return foundPlaces(await placeSearch.search(wanted, latitude, longitude, AREA_DEGREES));
}
