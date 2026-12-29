import { distanceKm, type Position, type Trip } from '../tracking/trip';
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

export const counted = (trips: readonly Drive[]) => trips.filter((trip) => !trip.excluded);

export type Day = {
  key: string;
  title: string;
  weekday: string;
  number: string;
  /** The car's own distance. */
  km: number;
  /** In the order they were driven, also those from another car. */
  trips: Drive[];
};

/** Every day from today back to the first trip, but at least a week. A trip belongs to the day it started. */
export function tripDays(trips: readonly Drive[], now: number): Day[] {
  const keyOf = (day: Date) => `${day.getFullYear()}-${day.getMonth() + 1}-${day.getDate()}`;
  const byDay = new Map<string, Drive[]>();
  for (const trip of [...trips].sort((a, b) => a.startedAt - b.startedAt)) {
    const key = keyOf(new Date(trip.startedAt));
    byDay.set(key, [...(byDay.get(key) ?? []), trip]);
  }
  const today = new Date(now);
  const first = new Date(Math.min(now, ...trips.map((trip) => trip.startedAt)));
  first.setHours(0, 0, 0, 0);
  const days: Day[] = [];
  for (let i = 0; ; i++) {
    const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
    if (i >= 7 && day < first) return days;
    const own = byDay.get(keyOf(day)) ?? [];
    days.push({
      key: keyOf(day),
      title: i === 0 ? t('Bugün') : i === 1 ? t('Dün') : date(+day),
      weekday: day.toLocaleDateString(locale(), { weekday: 'short' }),
      number: String(day.getDate()),
      km: totals(own).km,
      trips: own,
    });
  }
}

export type Stop = {
  /** Where the car stood. Undefined where no point was recorded. */
  place?: Position;
  /** Missing before the first drive. */
  arrived?: number;
  /** Missing after the last drive. */
  left?: number;
};
/** A day as it happened: where the car stood and what it drove, by turns. */
export type Moment = { stop: Stop } | { drive: Drive };

/** A car that is parked and driven off again is within this distance both times. */
const SAME_PLACE_KM = 1;

export function timeline(
  trips: readonly Drive[],
  ends: (trip: Drive) => { start?: Position; end?: Position },
): Moment[] {
  const moments: Moment[] = [];
  trips.forEach((trip, i) => {
    const { start, end } = ends(trip);
    const before = trips[i - 1];
    const last = moments[moments.length - 1];
    const parked = last && 'stop' in last ? last.stop : undefined;
    const same =
      parked &&
      before.excluded === trip.excluded &&
      (!parked.place || !start || distanceKm(parked.place, start) < SAME_PLACE_KM);
    if (same) parked.left = trip.startedAt;
    else moments.push({ stop: { place: start, left: trip.startedAt } });
    moments.push({ drive: trip });
    // The drive in progress has no end yet.
    if (trip.id !== null) moments.push({ stop: { place: end, arrived: trip.endedAt } });
  });
  return moments;
}

/** The trips of today and the days before it, `days` in all. */
export function lastDays(trips: readonly Drive[], days: number, now: number) {
  const from = new Date(now);
  from.setHours(0, 0, 0, 0);
  from.setDate(from.getDate() - days + 1);
  return trips.filter((trip) => trip.startedAt >= +from);
}

/** What the trips add up to, without those from another car. */
export function totals(trips: readonly Drive[]) {
  const own = counted(trips);
  const sum = (value: (trip: Drive) => number) => own.reduce((all, trip) => all + value(trip), 0);
  const km = sum((trip) => trip.distanceKm);
  const litres = sum((trip) => trip.fuelLitres);
  return {
    count: own.length,
    km,
    litres,
    elapsed: sum((trip) => trip.endedAt - trip.startedAt),
    /** Litres per 100 km, or null without any distance. */
    average: km > 0 ? (litres / km) * 100 : null,
  };
}
