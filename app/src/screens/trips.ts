import type { Trip } from '../tracking/trip';

/** The trip in progress has no id until it finishes. */
export type Drive = Trip & { id: number | null; fuelLitres: number; excluded: boolean };

export const number = (n: number, digits = 0) =>
  n.toLocaleString('tr-TR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const clock = (ms: number) =>
  new Date(ms).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
export const date = (ms: number) =>
  new Date(ms).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
/** The same time one calendar day earlier. */
export function dayBefore(now: number) {
  const day = new Date(now);
  day.setDate(day.getDate() - 1);
  return day.getTime();
}
export const isHighway = (trip: Drive) => trip.averageMovingKmh >= 60;
export const road = (trip: Drive) => (isHighway(trip) ? 'Şehir dışı' : 'Şehir içi');

export function tripTimes(trip: Drive) {
  const start = new Date(trip.startedAt);
  const end = new Date(trip.endedAt);
  const day = (value: Date) => Date.UTC(value.getFullYear(), value.getMonth(), value.getDate());
  const days = (day(end) - day(start)) / 86400000;
  return clock(trip.startedAt) + '–' + clock(trip.endedAt) + (days ? ' (+' + days + ' gün)' : '');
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
    title: key === todayKey ? 'Bugün' : key === yesterdayKey ? 'Dün' : key,
  }));
}

export function duration(trip: Drive) {
  const elapsed = trip.endedAt - trip.startedAt;
  if (elapsed < 60000) return '1 dk’dan az';
  const minutes = Math.round(elapsed / 60000);
  if (minutes < 60) return minutes + ' dk';
  return Math.floor(minutes / 60) + ' sa' + (minutes % 60 ? ' ' + (minutes % 60) + ' dk' : '');
}

export function setTripExcluded(trips: readonly Drive[], id: number, excluded: boolean) {
  return trips.map((trip) => (trip.id === id ? { ...trip, excluded } : trip));
}
