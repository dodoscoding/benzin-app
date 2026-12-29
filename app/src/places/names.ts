import { t } from '../i18n';
import { beginning, inOrder, savedPlaceAt, type SavedPlace, type TripEnds } from './visits';

/** The driver's own names for where a trip began and ended, where it has them. */
export type EndNames = { from?: string; to?: string };

export function nameOf({ kind, name }: Pick<SavedPlace, 'kind' | 'name'>): string {
  if (kind === 'home') return t('Ev');
  if (kind === 'work') return t('İş');
  if (kind === 'school') return t('Okul');
  return name ?? '';
}

/** By the start of each trip. */
export function endNames(trips: readonly TripEnds[], saved: readonly SavedPlace[]) {
  const names = new Map<number, EndNames>();
  inOrder(trips).forEach((trip, i, all) => {
    const [from, to] = [beginning(trip, all[i - 1]), trip.last].map((point) => {
      const place = savedPlaceAt(point, saved);
      return place ? nameOf(place) : undefined;
    });
    names.set(trip.startedAt, { from, to });
  });
  return names;
}
