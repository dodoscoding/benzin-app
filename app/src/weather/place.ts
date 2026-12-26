import { db } from '../db/database';
import { currentPlace } from '../tracking/tracker';

type Place = { latitude: number; longitude: number };

const lastPlace = () =>
  db.getFirstSync<Place>('SELECT latitude, longitude FROM trip_point ORDER BY time DESC LIMIT 1');

/**
 * The place whose weather is asked for: where the phone is, or the last point of any trip when that
 * can't be read now. Null without location access: a driver who took it back sends no old place.
 */
export const weatherPlace = (): Promise<Place | null> => currentPlace().catch(lastPlace);
