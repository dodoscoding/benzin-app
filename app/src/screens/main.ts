import type { Fuel } from 'fuel-engine';
import { fuelDate, tankPercent } from './fuelPage';
import { clock, date, dayBefore, number, type Drive } from './trips';
import { percentText, t } from '../i18n';

export function rangeDisplay(km: number) {
  const rounded = Math.round(km / 10) * 10;
  return { low: rounded < 100, km: rounded };
}

/** The tank bar. A null level is unknown, which is not the same as an empty tank. */
export function tankDisplay(litres: number | null, capacity: number, estimated = false) {
  if (litres === null) return { target: 0, percent: null, label: t('Yakıt seviyesi bilinmiyor') };
  const target = Math.min(1, Math.max(0, litres / capacity));
  const percent = tankPercent(litres, capacity);
  return {
    target,
    percent: (estimated ? '~' : '') + percentText(percent),
    label: t(
      estimated
        ? 'Depo yaklaşık yüzde {percent} dolu, {litres} litre'
        : 'Depo yüzde {percent} dolu, {litres} litre',
      { percent, litres: number(litres, 1) },
    ),
  };
}

/** What the main screen says about the fuel. An unknown level has no numbers and isn't low. */
export function fuelDisplay(fuel: Pick<Fuel, 'litres' | 'rangeKm'> | null, capacity: number) {
  if (!fuel) return { low: false, km: null, litres: null };
  return {
    ...rangeDisplay(fuel.rangeKm),
    litres: {
      left: t('{litres} L kaldı', { litres: number(fuel.litres, 1) }),
      empty: t('{litres} L boş', { litres: number(capacity - fuel.litres, 1) }),
    },
  };
}

/** Names the day when it isn't today. Null without any history, as there is nothing to date. */
export function updateStamp(updatedAt: number | null, now: number) {
  if (updatedAt === null) return null;
  const day = date(updatedAt);
  const when =
    day === date(now)
      ? ''
      : day === date(dayBefore(now))
        ? t('dün') + ' '
        : fuelDate(updatedAt, now) + ' ';
  return when + clock(updatedAt);
}

export function updateText(updatedAt: number | null, now: number) {
  const stamp = updateStamp(updatedAt, now);
  return stamp === null ? null : t('Güncelleme {stamp}', { stamp });
}

export function latestTrip(trips: readonly Drive[]) {
  let latest: Drive | undefined;
  for (const trip of trips) {
    if (!trip.excluded && (!latest || trip.startedAt > latest.startedAt)) latest = trip;
  }
  return latest;
}
