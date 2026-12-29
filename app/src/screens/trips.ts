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
  const day = date(startedAt);
  if (day === date(now)) return `${t('Bugün')} ${clock(startedAt)}`;
  if (day === date(dayBefore(now))) return `${t('Dün')} ${clock(startedAt)}`;
  if (new Date(startedAt).getFullYear() !== new Date(now).getFullYear()) return day;
  const short = new Date(startedAt).toLocaleDateString(locale(), {
    day: 'numeric',
    month: 'short',
  });
  return `${short} ${clock(startedAt)}`;
}
