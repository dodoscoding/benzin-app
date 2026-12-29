import type { Trip } from '../tracking/trip';
import { locale, t } from '../i18n';

/** The trip in progress has no id until it finishes. */
export type Drive = Trip & { id: number | null; fuelLitres: number; excluded: boolean };

export const number = (n: number, digits = 0) =>
  n.toLocaleString(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const clock = (ms: number) =>
  new Date(ms).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
export const date = (ms: number) =>
  new Date(ms).toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' });
/** The same time one calendar day earlier. */
export function dayBefore(now: number) {
  const day = new Date(now);
  day.setDate(day.getDate() - 1);
  return day.getTime();
}
export const isHighway = (trip: Drive) => trip.averageMovingKmh >= 60;
export const road = (trip: Drive) => (isHighway(trip) ? t('Şehir dışı') : t('Şehir içi'));

export const duration = (trip: Drive) => timeText(trip.endedAt - trip.startedAt);

export function timeText(elapsed: number) {
  if (elapsed < 60000) return t('1 dk’dan az');
  const minutes = Math.round(elapsed / 60000);
  if (minutes < 60) return t('{minutes} dk', { minutes });
  return (
    t('{hours} sa', { hours: Math.floor(minutes / 60) }) +
    (minutes % 60 ? ' ' + t('{minutes} dk', { minutes: minutes % 60 }) : '')
  );
}

export function setTripExcluded(trips: readonly Drive[], id: number, excluded: boolean) {
  return trips.map((trip) => (trip.id === id ? { ...trip, excluded } : trip));
}

/** The last start first. */
export const newestFirst = (trips: readonly Drive[]) =>
  [...trips].sort((a, b) => b.startedAt - a.startedAt);

/** When a trip started, in as few words as the day allows. */
export function started({ startedAt }: Drive, now: number) {
  const day = dayName({ startedAt }, now);
  if (day !== date(startedAt)) return `${day} ${clock(startedAt)}`;
  if (new Date(startedAt).getFullYear() !== new Date(now).getFullYear()) return day;
  const short = new Date(startedAt).toLocaleDateString(locale(), {
    day: 'numeric',
    month: 'short',
  });
  return `${short} ${clock(startedAt)}`;
}

/** “Bugün”, “Dün” or the date that a trip started on. */
export function dayName({ startedAt }: Pick<Drive, 'startedAt'>, now = Date.now()) {
  const day = date(startedAt);
  return day === date(now) ? t('Bugün') : day === date(dayBefore(now)) ? t('Dün') : day;
}

/** The trips that started on the same day as this one, in the order they were driven. */
export const sameDay = (trips: readonly Drive[], { startedAt }: Drive) =>
  newestFirst(trips.filter((trip) => date(trip.startedAt) === date(startedAt))).reverse();

/** What the trips add up to, without those from another car. */
export function totals(trips: readonly Drive[]) {
  const own = trips.filter((trip) => !trip.excluded);
  const sum = (value: (trip: Drive) => number) => own.reduce((all, trip) => all + value(trip), 0);
  return {
    km: sum((trip) => trip.distanceKm),
    litres: sum((trip) => trip.fuelLitres),
    elapsed: sum((trip) => trip.endedAt - trip.startedAt),
  };
}
