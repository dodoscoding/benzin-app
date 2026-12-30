import { number } from '../screens/trips';
import { distanceKm, type Position } from '../tracking/trip';
import type { Camera } from './driving';
import type { Spot, SpotKind } from './spots';
import { shownBy, type Place } from './tilted';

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
/** What a mark covers around its place, in points of the screen, with a little room beside it. */
type Box = { left: number; right: number; up: number; down: number };
const ROUND: Box = { left: 17, right: 17, up: 17, down: 17 };
const LABELLED: Box = { left: 19, right: 90, up: 19, down: 19 };
/** The large pin of the chosen one, which stands on its place. */
const PINNED: Box = { left: 33, right: 33, up: 81, down: 17 };
/** The glowing disc of the chosen one, with its distance beside it. */
const LIT: Box = { left: 27, right: 118, up: 27, down: 27 };
const CAR: Box = { left: 38, right: 38, up: 62, down: 46 };
/** More would make the map slow to move. */
const MOST = 70;

/**
 * The marks a map draws: only those in sight, and none that would touch another. `first` is the one the
 * driver looks at and always stands.
 */
export function pinsFor(
  spots: readonly Spot[],
  { place, altitude }: { place: Place; altitude: number },
  size: { width: number; height: number },
  first?: Spot,
  {
    labelled = false,
    night = false,
    hidden = () => false,
  }: {
    /** Whether the stations have their distance beside them. */
    labelled?: boolean;
    /** Drawn as lights, without the large pin. */
    night?: boolean;
    /** What lies under a button. */
    hidden?: (point: { x: number; y: number }) => boolean;
  } = {},
): Spot[] {
  const seen = shownBy({ altitude });
  const boxOf = ({ kind }: Spot) =>
    kind === 'car' ? CAR : kind === 'station' && labelled ? LABELLED : ROUND;
  const shown: { spot: Spot; x: number; y: number; box: Box }[] = [];
  if (first) {
    const box = first.kind === 'car' ? CAR : night ? LIT : PINNED;
    shown.push({ spot: first, ...(place(first) ?? { x: -1e4, y: -1e4 }), box });
  }
  const inSight = spots.flatMap((spot) => {
    if (spot.id === first?.id || seen >= (SEEN_BELOW[spot.kind] ?? Infinity)) return [];
    const point = place(spot);
    // A little beyond the edges, so that they don't appear under the finger.
    return point &&
      Math.abs(point.x - size.width / 2) < size.width * 0.6 &&
      Math.abs(point.y - size.height / 2) < size.height * 0.6 &&
      !hidden(point)
      ? [{ spot, ...point, box: boxOf(spot) }]
      : [];
  });
  for (const kind of ORDER)
    for (const one of inSight) {
      if (shown.length >= MOST) break;
      if (one.spot.kind !== kind) continue;
      const free = shown.every(
        ({ x, y, box }) =>
          one.x + one.box.right <= x - box.left ||
          one.x - one.box.left >= x + box.right ||
          one.y + one.box.down <= y - box.up ||
          one.y - one.box.up >= y + box.down,
      );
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

/** The circles around the driver, in metres: round numbers, and three that fit on the screen. */
export function rings(altitude: number): number[] {
  const least = altitude * 0.13;
  const ten = 10 ** Math.floor(Math.log10(least));
  const step = [1, 2.5, 5, 10].map((times) => times * ten).find((one) => one >= least)!;
  return [1, 2, 3].map((times) => times * step);
}
