import { db } from '../db/database';
import { t } from '../i18n';
import { updateStamp } from '../screens/main';
import { currentPlace } from '../tracking/tracker';
import { weatherAnswer } from './consent';

type Place = { latitude: number; longitude: number };

/** Where the weather is asked for, or why there is no such place. */
export type WeatherPlace =
  | (Place & { from: 'phone' })
  | (Place & { from: 'trip'; time: number })
  | { from: 'noAccess' | 'none' };

/** An older trip end says too little about where the car is now. */
const TRIP_PLACE_MS = 24 * 3_600_000;

function lastPlace(): WeatherPlace {
  const point = db.getFirstSync<Place & { time: number }>(
    'SELECT latitude, longitude, time FROM trip_point ORDER BY time DESC LIMIT 1',
  );
  const age = point ? Date.now() - point.time : -1;
  return point && age >= 0 && age <= TRIP_PLACE_MS ? { from: 'trip', ...point } : { from: 'none' };
}

/**
 * Where the phone is, or the last point of any trip of the past day when that can't be read now.
 * Null, and nothing is read, unless the driver agreed to send it. A driver who took location access
 * back sends no old place either.
 */
export async function weatherPlace(): Promise<WeatherPlace | null> {
  const allowed = () => weatherAnswer() === 'yes';
  if (!allowed()) return null;
  const place = await currentPlace().then(
    (now): WeatherPlace => (now ? { from: 'phone', ...now } : { from: 'noAccess' }),
    () => (allowed() ? lastPlace() : null),
  );
  // Asked again: it may have been switched off while the position was read.
  return allowed() ? place : null;
}

/** What is said beside the weather about its place. Empty where that is where the phone is. */
export function placeNote(place: WeatherPlace, now: number): string {
  switch (place.from) {
    case 'phone':
      return '';
    case 'trip':
      return t('Konumun alınamadı. Hava, son yolculuğunun bittiği yere göre ({when}).', {
        when: updateStamp(place.time, now)!,
      });
    case 'noAccess':
      return t('Hava için konum izni gerekiyor.');
    case 'none':
      return t('Konumun şu an alınamadı, bu yüzden hava gösterilmiyor.');
  }
}
