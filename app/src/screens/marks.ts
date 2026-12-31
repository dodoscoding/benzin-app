import { createContext } from 'react';
import { savedPlaceAt, type PlaceKind, type SavedPlace } from '../places/visits';
import { stations } from '../stations/stations';
import { stopsOf, type TripStop } from '../tracking/stops';
import { distanceKm, type Position, type RoutePoint } from '../tracking/trip';
import type { Region } from './keepRegion';

/** The driver's own places, for the maps of the trips page. */
export const OwnPlaces = createContext<readonly SavedPlace[]>([]);

export type Mark = Position & { kind: PlaceKind };
/** Where the car stood on the way. The kind is that of a known place, else it is only a stop. */
export type StopMark = TripStop & { kind?: PlaceKind; icon?: string | null; name?: string | null };

const AT_STATION_KM = 0.1;

/** The stops of a trip, with what the places are to the driver. */
export const stopMarks = (
  points: readonly RoutePoint[],
  places: readonly SavedPlace[],
  listed: readonly (readonly [latitude: number, longitude: number])[] = stations,
): StopMark[] =>
  stopsOf(points).map((stop) => {
    const place = savedPlaceAt(stop, places);
    if (place) return { ...stop, kind: place.kind, icon: place.icon, name: place.name };
    const station = listed.some(
      ([latitude, longitude]) => distanceKm(stop, { latitude, longitude }) <= AT_STATION_KM,
    );
    return station ? { ...stop, kind: 'station' } : stop;
  });

/** Wide enough for the station's forecourt and an inexact position, and not for the next street. */
const AT_ROAD_KM = 0.12;

/** From a point to the straight line between two others, on ground that is flat at this size. */
function distanceToLine(point: Position, a: Position, b: Position) {
  const narrow = Math.cos((point.latitude * Math.PI) / 180);
  const [ax, ay] = [(a.longitude - point.longitude) * narrow, a.latitude - point.latitude];
  const [bx, by] = [(b.longitude - point.longitude) * narrow, b.latitude - point.latitude];
  const [dx, dy] = [bx - ax, by - ay];
  const along = dx || dy ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / (dx * dx + dy * dy))) : 0;
  return Math.hypot(ax + along * dx, ay + along * dy) * 111.2;
}

/** The kinds of the driver's own places where a road begins and ends. */
export function endKinds(points: readonly Position[], places: readonly SavedPlace[]) {
  return [points[0], points[points.length - 1]].map((p) => p && savedPlaceAt(p, places)?.kind);
}

/**
 * What is marked on a map beside the ends of its roads: the driver's own places in its region, and the
 * petrol stations along the roads. The marks have to keep `apart`, as a part of the map's width, and
 * the first come first.
 */
export function marksFor(
  roads: readonly (readonly Position[])[],
  region: Region,
  {
    places,
    apart,
    stops = [],
    listed = stations,
  }: {
    places: readonly SavedPlace[];
    apart: number;
    /** They have marks of their own, which come first. */
    stops?: readonly Position[];
    listed?: readonly (readonly [latitude: number, longitude: number])[];
  },
): Mark[] {
  const inside = ({ latitude, longitude }: Position) =>
    Math.abs(latitude - region.latitude) < region.latitudeDelta / 2 &&
    Math.abs(longitude - region.longitude) < region.longitudeDelta / 2;
  const width = distanceKm(
    { latitude: region.latitude, longitude: region.longitude - region.longitudeDelta / 2 },
    { latitude: region.latitude, longitude: region.longitude + region.longitudeDelta / 2 },
  );
  const taken = [...roads.flatMap((points) => [points[0], points[points.length - 1]]), ...stops];
  const marks: Mark[] = [];
  const add = (mark: Mark) => {
    if (taken.some((other) => distanceKm(mark, other) < apart * width)) return;
    taken.push(mark);
    marks.push(mark);
  };
  for (const { kind, latitude, longitude } of places)
    if (inside({ latitude, longitude })) add({ kind, latitude, longitude });
  for (const [latitude, longitude] of listed) {
    const at = { latitude, longitude };
    if (
      inside(at) &&
      roads.some((points) =>
        points.some((p, i) => i > 0 && distanceToLine(at, points[i - 1], p) <= AT_ROAD_KM),
      )
    )
      add({ kind: 'station', ...at });
  }
  return marks;
}
