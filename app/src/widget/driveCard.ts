import type { StartPlace } from './startPlace';
import { clock, duration, number, type Drive } from '../screens/trips';
import { t } from '../i18n';

const NO_TRIP = {
  tripKm: '',
  tripSince: '',
  tripTime: '',
  tripFuel: '',
  tripFrom: '',
  tripIcon: '',
  tripLeft: '',
};

/**
 * What the drive card on the lock screen shows of the trip in progress. All empty without one. Where the
 * driver is going isn't known on the way, so only the start has a name, and never an address.
 */
export function driveCard(
  trips: readonly Drive[],
  startOf: (trip: Drive) => StartPlace | null = () => null,
): typeof NO_TRIP {
  const trip = trips.find(({ id, excluded }) => id === null && !excluded);
  if (!trip) return NO_TRIP;
  const start = startOf(trip);
  return {
    tripKm: number(trip.distanceKm, trip.distanceKm < 99.95 ? 1 : 0),
    // In seconds, as Swift reads it. The card counts from here by itself.
    tripSince: String(trip.startedAt / 1000),
    // For when nothing new has come in for a while, and counting on would be a guess.
    tripTime: duration(trip),
    tripFuel: number(trip.fuelLitres, 1),
    tripFrom: start?.name ?? '',
    tripIcon: start?.icon ?? '',
    tripLeft: t('çıkış {time}', { time: clock(trip.startedAt) }),
  };
}
