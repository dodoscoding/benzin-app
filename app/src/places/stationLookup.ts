import { subscribe } from '../db/changes';
import { nearestStation } from '../stations/nearestStation';
import type { Position } from '../tracking/trip';
import { savedPlaces } from './store';

let own: (readonly [number, number])[] | undefined;
subscribe(() => {
  own = undefined;
});

/** The nearest station of the bundled list and of those the driver added. */
export function nearestKnownStation(point: Position) {
  own ??= savedPlaces()
    .filter(({ kind }) => kind === 'station')
    .map(({ latitude, longitude }) => [latitude, longitude] as const);
  const listed = nearestStation(point);
  const added = nearestStation(point, own);
  return added && (!listed || added.distanceM < listed.distanceM) ? added : listed;
}
