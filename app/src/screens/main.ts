import { fuelDate } from './fuelPage';
import { clock, date, number, type Drive } from './trips';

export function rangeDisplay(km: number) {
  const rounded = Math.round(km / 10) * 10;
  return { low: rounded < 100, km: rounded };
}

/** The tank bar. A null level is unknown, which is not the same as an empty tank. */
export function tankDisplay(level: number | null, capacity: number) {
  if (level === null) return { target: 0, percent: null, label: 'Depo seviyesi bilinmiyor' };
  const target = Math.min(1, Math.max(0, level / capacity));
  const percent = Math.round(target * 100);
  return {
    target,
    percent: '%' + percent,
    label: 'Depo yüzde ' + percent + ' dolu, ' + number(level, 1) + ' litre',
  };
}

/** What the main screen says about the fuel. An unknown level has no numbers and isn't low. */
export function fuelDisplay(fuel: { litres: number; rangeKm: number } | null, capacity: number) {
  if (!fuel) return { low: false, km: null, litres: null };
  return {
    ...rangeDisplay(fuel.rangeKm),
    litres: {
      left: number(fuel.litres, 1) + ' L kaldı',
      empty: number(capacity - fuel.litres, 1) + ' L boş',
    },
  };
}

/** Names the day when it isn't today. Null without any history, as there is nothing to date. */
export function updateText(updatedAt: number | null, now: number) {
  if (updatedAt === null) return null;
  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  const day = date(updatedAt);
  const when =
    day === date(now)
      ? ''
      : day === date(yesterday.getTime())
        ? 'dün '
        : fuelDate(updatedAt, now) + ' ';
  return 'Güncelleme ' + when + clock(updatedAt);
}

export function latestTrip(trips: readonly Drive[]) {
  let latest: Drive | undefined;
  for (const trip of trips) {
    if (!trip.excluded && (!latest || trip.startedAt > latest.startedAt)) latest = trip;
  }
  return latest;
}
