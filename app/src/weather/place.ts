import { db } from '../db/database';
import { currentPlace } from '../tracking/tracker';
import { weatherAnswer } from './consent';

type Place = { latitude: number; longitude: number };

const lastPlace = () =>
  db.getFirstSync<Place>('SELECT latitude, longitude FROM trip_point ORDER BY time DESC LIMIT 1');

/**
 * The place whose weather is asked for: where the phone is, or the last point of any trip when that
 * can't be read now. Null, and nothing is read, unless the driver agreed to send it. Null also
 * without location access: a driver who took it back sends no old place.
 */
export async function weatherPlace(): Promise<Place | null> {
  const allowed = () => weatherAnswer() === 'yes';
  if (!allowed()) return null;
  const place = await currentPlace().catch(() => (allowed() ? lastPlace() : null));
  // Asked again: it may have been switched off while the position was read.
  return allowed() ? place : null;
}
