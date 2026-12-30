import { distanceKm, type Position } from '../tracking/trip';
import type { PlaceKind, SavedPlace } from '../places/visits';
import { stations } from '../stations/stations';
import { parking } from './parking';
import { repairShops, stationNames } from './shops';

export type SpotKind = 'station' | 'repair' | 'parking' | 'own' | 'car';

/** Something the driver map marks. */
export type Spot = Position & {
  id: string;
  kind: SpotKind;
  /** Empty where nobody says how it is called. */
  name: string;
  /** What one of the driver's own places is to them. */
  place?: { kind: PlaceKind; icon?: string | null };
};

/** Two lists rarely put a station on the same spot. Further apart, it may be the one next to it. */
const SAME_M = 120;
/** Of latitude, rounded down as in `nearestStation`. */
const M_PER_DEGREE = 111_000;

type Point = readonly [latitude: number, longitude: number];
type Named = readonly [latitude: number, longitude: number, name: string];

/** The stations with their names, each name at the one station it is nearest to. */
export function namedStations(points: readonly Point[], names: readonly Named[]): Spot[] {
  const pairs: { station: number; name: number; metres: number }[] = [];
  points.forEach(([latitude, longitude], station) =>
    names.forEach(([lat, lon], name) => {
      if (Math.abs(lat - latitude) * M_PER_DEGREE > SAME_M) return;
      const metres = distanceKm({ latitude, longitude }, { latitude: lat, longitude: lon }) * 1000;
      if (metres <= SAME_M) pairs.push({ station, name, metres });
    }),
  );
  const found = new Map<number, string>();
  const used = new Set<number>();
  for (const { station, name } of pairs.sort((a, b) => a.metres - b.metres)) {
    if (found.has(station) || used.has(name)) continue;
    found.set(station, names[name][2]);
    used.add(name);
  }
  return points.map(([latitude, longitude], i) => ({
    id: `station:${latitude}:${longitude}`,
    kind: 'station',
    name: found.get(i) ?? '',
    latitude,
    longitude,
  }));
}

let listed: { station: Spot[]; repair: Spot[]; parking: Spot[] } | undefined;

/** The lists that come with the app. Worked out once, when the map is first opened. */
export function listedSpots() {
  listed ??= {
    station: namedStations(stations, stationNames),
    repair: repairShops.map(([latitude, longitude, name]) => ({
      id: `repair:${latitude}:${longitude}:${name}`,
      kind: 'repair',
      name,
      latitude,
      longitude,
    })),
    parking: parking.map(([latitude, longitude]) => ({
      id: `parking:${latitude}:${longitude}`,
      kind: 'parking',
      name: '',
      latitude,
      longitude,
    })),
  };
  return listed;
}

/** The driver's own places. `nameOf` says how one is called in the app's language. */
export const ownSpots = (
  places: readonly SavedPlace[],
  nameOf: (place: SavedPlace) => string,
): Spot[] =>
  places.map((place) => ({
    id: `own:${place.id}`,
    kind: 'own',
    name: nameOf(place),
    latitude: place.latitude,
    longitude: place.longitude,
    place: { kind: place.kind, icon: place.icon },
  }));

type Driven = { id: number | null; endedAt: number; excluded?: boolean };

/**
 * Where this car was left: the end of its last trip. Null while it is driven, after a trip that was
 * in another car only, or where no route was kept.
 */
export function parkedAt<T extends Driven>(
  trips: readonly T[],
  readRoute?: (trip: T) => readonly Position[],
): Position | null {
  if (!readRoute || trips.some(({ id }) => id === null)) return null;
  const last = trips
    .filter(({ excluded }) => !excluded)
    .reduce<T | null>((a, b) => (a && a.endedAt >= b.endedAt ? a : b), null);
  const end = last && readRoute(last).at(-1);
  return end ? { latitude: end.latitude, longitude: end.longitude } : null;
}
