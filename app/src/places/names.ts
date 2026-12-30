import { t } from '../i18n';
import type { OwnIcon } from './placeIcon';
import {
  beginning,
  inOrder,
  savedPlaceAt,
  type PlaceKind,
  type SavedPlace,
  type TripEnds,
} from './visits';

type OwnEnd = { kind: PlaceKind; name: string; icon?: string };
/** The driver's own places where a trip began and ended, where it has them. */
export type EndNames = { from?: OwnEnd; to?: OwnEnd };

export function nameOf({ kind, name }: Pick<SavedPlace, 'kind' | 'name'>): string {
  if (kind === 'home') return t('Ev');
  if (kind === 'work') return t('İş');
  if (kind === 'school') return t('Okul');
  if (kind === 'station') return t('Benzinlik');
  return name ?? '';
}

/** What a picture shows, for a driver who can't see it. */
export function iconName(icon: OwnIcon): string {
  if (icon === 'home') return t('Ev');
  if (icon === 'work') return t('İş');
  if (icon === 'heart') return t('Kalp');
  if (icon === 'cart') return t('Market');
  if (icon === 'gym') return t('Spor');
  if (icon === 'food') return t('Yemek');
  if (icon === 'health') return t('Sağlık');
  if (icon === 'sea') return t('Deniz');
  if (icon === 'star') return t('Yıldız');
  return t('İğne');
}

/** By the start of each trip. */
export function endNames(trips: readonly TripEnds[], saved: readonly SavedPlace[]) {
  const names = new Map<number, EndNames>();
  inOrder(trips).forEach((trip, i, all) => {
    const [from, to] = [beginning(trip, all[i - 1]), trip.last].map((point) => {
      const place = savedPlaceAt(point, saved);
      return place
        ? {
            kind: place.kind,
            name: nameOf(place),
            icon: place.icon ?? undefined,
          }
        : undefined;
    });
    names.set(trip.startedAt, { from, to });
  });
  return names;
}
