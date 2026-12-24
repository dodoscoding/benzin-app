import { clock, number, type Drive } from './trips';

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

/** Null without any history, as there is nothing to date. */
export function updateText(updatedAt: number | null) {
  return updatedAt === null ? null : 'Güncelleme ' + clock(updatedAt);
}

export function latestTrip(trips: readonly Drive[]) {
  let latest: Drive | undefined;
  for (const trip of trips) {
    if (!trip.excluded && (!latest || trip.startedAt > latest.startedAt)) latest = trip;
  }
  return latest;
}
