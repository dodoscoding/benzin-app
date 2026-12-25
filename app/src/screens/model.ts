import type { Trip } from '../tracking/trip';

export type Drive = Trip & { id: number; fuelLitres: number; excluded: boolean };
export type Vehicle = {
  finish?: import('../garage/garage').Finish;
  name: string;
  body: 'sedan' | 'hatchback' | 'suv';
  capacity: number;
  average: number;
};
export type Fill = { time: number; litres: number; full: boolean };
export type Reading = { time: number; km: number };
export type Estimate = {
  percent: number;
  range: number;
  minKm: number;
  maxKm: number;
  city: number;
  highway: number;
  correctedAt: number;
};
export type EntryActions = { onFill: () => void; onReading: () => void };
export type Tracking = 'on' | 'off' | 'limited';

export const number = (n: number, digits = 0) =>
  n.toLocaleString('tr-TR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
export const clock = (ms: number) =>
  new Date(ms).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
export const date = (ms: number) =>
  new Date(ms).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', year: 'numeric' });
export const isHighway = (trip: Drive) => trip.averageMovingKmh >= 60;
export const road = (trip: Drive) => (isHighway(trip) ? 'Şehir dışı' : 'Şehir içi');

export function tripTimes(trip: Drive) {
  const start = new Date(trip.startedAt);
  const end = new Date(trip.endedAt);
  const day = (value: Date) => Date.UTC(value.getFullYear(), value.getMonth(), value.getDate());
  const days = (day(end) - day(start)) / 86400000;
  return clock(trip.startedAt) + '–' + clock(trip.endedAt) + (days ? ' (+' + days + ' gün)' : '');
}

export function groupTrips(trips: Drive[], now = Date.now()) {
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const todayKey = date(now);
  const yesterdayKey = date(yesterday.getTime());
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

export function panoRange(km: number) {
  const low = km < 100;
  // Keep a rounded estimate from contradicting the warning near 0 and 100 km.
  const displayKm = km < 10 || (low && km >= 95) ? Math.floor(km) : Math.round(km / 10) * 10;
  return { low, displayKm };
}

export function latestDrive(trips: Drive[]) {
  return trips.reduce<Drive | undefined>(
    (latest, trip) =>
      !trip.excluded && (!latest || trip.startedAt > latest.startedAt) ? trip : latest,
    undefined,
  );
}
