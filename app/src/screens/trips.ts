import type { EndNames } from '../places/names';
import type { Trip } from '../tracking/trip';
import { locale, t } from '../i18n';

/** The trip in progress has no id until it finishes. */
export type Drive = Trip &
  EndNames & {
    id: number | null;
    fuelLitres: number;
    excluded: boolean;
    /** Its car isn't known yet. Then it is excluded too. */
    unknown?: boolean;
  };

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

/** Litres on 100 km. Null for a trip too short to tell. */
export const consumption = ({ distanceKm, fuelLitres }: Drive) =>
  distanceKm >= 1 && fuelLitres > 0 ? (fuelLitres / distanceKm) * 100 : null;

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

/** “Bugün”, “Dün” or the day that a trip started on, with the year only where it is another one. */
export function dayName({ startedAt }: Pick<Drive, 'startedAt'>, now = Date.now()) {
  const day = date(startedAt);
  if (day === date(now)) return t('Bugün');
  if (day === date(dayBefore(now))) return t('Dün');
  if (new Date(startedAt).getFullYear() !== new Date(now).getFullYear()) return day;
  return new Date(startedAt).toLocaleDateString(locale(), {
    day: 'numeric',
    month: 'long',
    weekday: 'long',
  });
}

/** The days with trips, the last first, and in each the last trip first. */
export function byDay(trips: readonly Drive[]) {
  const days: { key: string; data: Drive[] }[] = [];
  for (const trip of newestFirst(trips)) {
    const key = date(trip.startedAt);
    if (days[days.length - 1]?.key === key) days[days.length - 1].data.push(trip);
    else days.push({ key, data: [trip] });
  }
  return days;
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
