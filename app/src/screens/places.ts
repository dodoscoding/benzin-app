import { currentLanguage, t } from '../i18n';
import { distanceKm, type Position } from '../tracking/trip';
import { placeList } from './placeList';

const IN_KM = 3.5;
const NEAR_KM = 10;

/** The place a point is in, or the one it is near. Null far from all of them, as outside Cyprus. */
export function placeName(point: Position | undefined): string | null {
  if (!point) return null;
  let best = placeList[0];
  let km = Infinity;
  for (const place of placeList) {
    const away = distanceKm(point, { latitude: place[0], longitude: place[1] });
    if (away < km) [best, km] = [place, away];
  }
  if (km > NEAR_KM) return null;
  const name = (currentLanguage() === 'en' && best[3]) || best[2];
  return km <= IN_KM ? name : t('{place} yakını', { place: name });
}

/** The way of a trip by its towns, such as “Lefkoşa → Girne”. Null where an end has no name. */
export function wayName(route: readonly Position[]): string | null {
  if (route.length < 2) return null;
  const [from, to] = [placeName(route[0]), placeName(route[route.length - 1])];
  if (!from || !to) return null;
  return from === to ? from : `${from} → ${to}`;
}
