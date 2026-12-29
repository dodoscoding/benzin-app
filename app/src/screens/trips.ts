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

export function tripTimes(trip: Drive) {
  const start = new Date(trip.startedAt);
  const end = new Date(trip.endedAt);
  const day = (value: Date) => Date.UTC(value.getFullYear(), value.getMonth(), value.getDate());
  const days = (day(end) - day(start)) / 86400000;
  return (
    clock(trip.startedAt) + '–' + clock(trip.endedAt) + (days ? t(' (+{n} gün)', { n: days }) : '')
  );
}

export function groupTrips(trips: readonly Drive[], now = Date.now()) {
  const todayKey = date(now);
  const yesterdayKey = date(dayBefore(now));
  const groups = new Map<string, Drive[]>();
  for (const trip of [...trips].sort((a, b) => b.startedAt - a.startedAt)) {
    const key = date(trip.startedAt);
    const group = groups.get(key);
    if (group) group.push(trip);
    else groups.set(key, [trip]);
  }
  return Array.from(groups, ([key, data]) => ({
    key,
    data,
    title: key === todayKey ? t('Bugün') : key === yesterdayKey ? t('Dün') : key,
  }));
}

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

export type Period = 'week' | 'month' | 'all';
export type Bar = {
  key: string;
  label: string;
  title: string;
  from: number;
  to: number;
  km: number;
};

export const counted = (trips: readonly Drive[]) => trips.filter((trip) => !trip.excluded);

/**
 * The bars of a period: a day each for the last 7 or 30 days, and a month each for everything. A trip
 * belongs to the day it started, and one from another car isn't in any bar.
 */
export function periodBars(trips: readonly Drive[], period: Period, now: number): Bar[] {
  const today = new Date(now);
  const [y, m, d] = [today.getFullYear(), today.getMonth(), today.getDate()];
  const bars: Bar[] = [];
  const add = (from: Date, to: Date, label: string, title: string) =>
    bars.push({ key: String(from.getTime()), label, title, from: +from, to: +to, km: 0 });
  if (period === 'all') {
    const first = new Date(Math.min(now, ...trips.map((trip) => trip.startedAt)));
    const months = (y - first.getFullYear()) * 12 + m - first.getMonth() + 1;
    for (let i = Math.max(6, months) - 1; i >= 0; i--) {
      const from = new Date(y, m - i, 1);
      const long = from.toLocaleDateString(locale(), { month: 'long', year: 'numeric' });
      const short = from.toLocaleDateString(locale(), { month: 'short' });
      add(from, new Date(y, m - i + 1, 1), short, long);
    }
  } else {
    for (let i = (period === 'week' ? 7 : 30) - 1; i >= 0; i--) {
      const from = new Date(y, m, d - i);
      const label =
        period === 'week'
          ? from.toLocaleDateString(locale(), { weekday: 'short' })
          : String(from.getDate());
      const title = i === 0 ? t('Bugün') : i === 1 ? t('Dün') : date(+from);
      add(from, new Date(y, m, d - i + 1), label, title);
    }
  }
  for (const trip of counted(trips)) {
    const bar = bars.find(({ from, to }) => trip.startedAt >= from && trip.startedAt < to);
    if (bar) bar.km += trip.distanceKm;
  }
  return bars;
}

/** The bar whose distance is written above it until the driver picks one: the longest, newest first. */
export const labelledBar = (bars: readonly Bar[]) =>
  bars.reduce<Bar | undefined>(
    (longest, bar) => (bar.km > 0 && bar.km >= (longest?.km ?? 0) ? bar : longest),
    undefined,
  );

/** The trips that started within the bars, also those from another car. */
export const tripsWithin = (trips: readonly Drive[], from: number, to: number) =>
  trips.filter((trip) => trip.startedAt >= from && trip.startedAt < to);

/** The shortest period that has a trip, so that the page never opens empty. */
export function firstPeriod(trips: readonly Drive[], now: number): Period {
  for (const period of ['week', 'month'] as const) {
    if (tripsWithin(trips, periodBars([], period, now)[0].from, Infinity).length) return period;
  }
  return trips.length ? 'all' : 'week';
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
