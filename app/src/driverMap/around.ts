import { number } from '../screens/trips';
import { distanceKm, type Position } from '../tracking/trip';
import type { Camera } from './driving';
import type { Spot, SpotKind } from './spots';
import { onScreen, shownBy } from './tilted';

/** No list of this map reaches further than Cyprus. */
const COVERED_KM = 60;

/** Whether the lists say anything about where the driver is. */
export const isCovered = (at: Position, stations: readonly Position[]) =>
  stations.some((station) => distanceKm(at, station) < COVERED_KM);

/** Nearest first, with how far each is in a straight line. */
export function nearestSpots(spots: readonly Spot[], at: Position, most: number) {
  return spots
    .map((spot) => ({ spot, km: distanceKm(at, spot) }))
    .sort((a, b) => a.km - b.km)
    .slice(0, most);
}

/** The first is drawn before all others where two would touch. */
const ORDER: readonly SpotKind[] = ['car', 'own', 'station', 'repair', 'parking'];
/** How much of the map may be seen, in degrees of latitude, before these would only crowd it. */
const SEEN_BELOW: Partial<Record<SpotKind, number>> = {
  repair: 0.2,
  parking: 0.05,
};
/** Between the middles of two marks, in points of the screen. */
const APART = 32;
/** How far a distance reaches to the right of its mark. */
const LABEL = 52;
/** How much higher than other marks the chosen one is. */
const TALL = 46;
/** More would make the map slow to move. */
const MOST = 70;

/**
 * The marks a map draws: only those in sight, and none that would touch another. `first` is the one the
 * driver looks at and always stands.
 */
export function pinsFor(
  spots: readonly Spot[],
  camera: Camera,
  size: { width: number; height: number },
  first?: Spot,
  /** Whether the stations have their distance beside them. */
  labelled = false,
): Spot[] {
  const place = onScreen(camera, size);
  const seen = shownBy(camera);
  const shown: { spot: Spot; x: number; y: number }[] = [];
  const at = first && place(first);
  if (first) shown.push({ spot: first, ...(at ?? { x: -1e4, y: -1e4 }) });
  const inSight = spots.flatMap((spot) => {
    if (spot.id === first?.id || seen >= (SEEN_BELOW[spot.kind] ?? Infinity)) return [];
    const point = place(spot);
    // A little beyond the edges, so that they don't appear under the finger.
    return point &&
      Math.abs(point.x - size.width / 2) < size.width * 0.6 &&
      Math.abs(point.y - size.height / 2) < size.height * 0.6
      ? [{ spot, ...point }]
      : [];
  });
  for (const kind of ORDER)
    for (const one of inSight) {
      if (shown.length >= MOST) break;
      if (one.spot.kind !== kind) continue;
      const wide = labelled && kind === 'station' ? LABEL : 0;
      const free = shown.every((other) => {
        const chosen = other.spot.id === first?.id;
        const label = labelled && !chosen && other.spot.kind === 'station' ? LABEL : 0;
        const right = one.x - other.x;
        const across = right > 0 ? right - label : -right - wide;
        // The chosen one is a tall pin that stands on its place.
        const tall = chosen && one.y < other.y ? TALL : 0;
        return (
          Math.hypot(Math.max(0, across), Math.max(0, Math.abs(one.y - other.y) - tall)) >= APART
        );
      });
      if (free) shown.push(one);
    }
  return shown.map(({ spot }) => spot);
}

/** Roads are longer than the straight line. Around the mountains by more than this. */
const DETOUR = 1.4;

/** Short enough for a card: “850 m”, “1,2 km”, “24 km”. */
export function distanceText(km: number) {
  const metres = Math.round((km * 1000) / 50) * 50;
  if (metres < 1000) return `${metres} m`;
  return `${number(km, km < 9.95 ? 1 : 0)} km`;
}

/** What says only that it is a company or a petrol station. A card doesn't have to repeat it. */
const COMMON =
  /[\s,.&-]+(ltd|şti|((ve )?(benzin|akaryakıt) )?[iİ]stasyonu|((service|filling|fuel|gas) )?station|λτδ)[\s.]*$/iu;
/** “Eva Petrol” is a name, “Kahraman 2 Petrol” is one without it too. */
const NAMED_PETROL = /^(\S+\s.*\S)\s+petrol$/iu;

/** “K-Pet Kaya Ltd. Petrol İstasyonu” is “K-Pet Kaya” on a card. */
export function shortName(name: string): string {
  const short = name.replace(COMMON, '').replace(NAMED_PETROL, '$1');
  return short === name || /^(petrol)?$/i.test(short) ? name : shortName(short);
}

/** Whether the fuel lasts as far as a place. Null while the range or the distance isn't known. */
export function reach(km: number | null, rangeKm: number | null | undefined) {
  if (km === null || rangeKm === null || rangeKm === undefined) return null;
  const road = km * DETOUR;
  if (rangeKm < road) return 'short';
  // An estimate of the range that is off by a fifth still gets there.
  return rangeKm * 0.8 < road ? 'close' : 'enough';
}

/** Turkish letters and accents don't have to be typed. */
export const fold = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/** The places whose name has every typed word at the start of one of its own, nearest first. */
export function findSpots(
  query: string,
  spots: readonly Spot[],
  at: Position,
  most = 12,
): ReturnType<typeof nearestSpots> {
  const typed = fold(query).split(' ').filter(Boolean);
  if (!typed.length) return [];
  const found = spots.filter(({ name }) => {
    const words = fold(name).split(' ');
    return typed.every((one) => words.some((word) => word.startsWith(one)));
  });
  return nearestSpots(found, at, most);
}

/** Opens the way there from where the phone is, in Google Maps or on its page without the app. */
export const directionsUrl = ({ latitude, longitude }: Position) =>
  'https://www.google.com/maps/dir/?api=1&travelmode=driving' +
  `&destination=${latitude.toFixed(5)},${longitude.toFixed(5)}`;

/** What the map shows, in Google Maps with its traffic. Its own marks can only be seen there. */
export const googleMapUrl = ({ center, altitude }: Camera) =>
  'https://www.google.com/maps/@?api=1&map_action=map&layer=traffic' +
  `&center=${center.latitude.toFixed(5)},${center.longitude.toFixed(5)}` +
  `&zoom=${Math.min(20, Math.max(7, Math.round(Math.log2(1000 / shownBy({ altitude })))))}`;

/** Far enough out to see the nearest station too, but never the whole island. */
export const zoomFor = (km: number | undefined) =>
  Math.min(0.6, Math.max(0.012, ((km ?? 0) / 111) * 5));
