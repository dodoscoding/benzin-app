import { afterEach, describe, expect, it } from 'vitest';
import { setLanguage } from '../i18n';
import {
  directionsUrl,
  googleMapUrl,
  distanceText,
  findSpots,
  isCovered,
  nearestSpots,
  pinsFor,
  reach,
  rings,
  shortName,
} from './around';
import type { Spot, SpotKind } from './spots';
import { cameraOver, onScreen } from './tilted';

const GIRNE = { latitude: 35.34, longitude: 33.32 };
const spot = (id: string, north: number, kind: SpotKind = 'station', name = id): Spot => ({
  id,
  kind,
  name,
  latitude: GIRNE.latitude + north,
  longitude: GIRNE.longitude,
});
const ids = (spots: readonly Spot[]) => spots.map(({ id }) => id);
const size = { width: 400, height: 800 };
/** From straight above, which makes the points easy to count. */
const camera = (shown: number) => {
  const { altitude } = cameraOver(GIRNE, { ...size, top: 0, bottom: 0 }, shown);
  return { altitude, place: onScreen({ center: GIRNE, heading: 0, pitch: 0, altitude }, size) };
};

afterEach(() => setLanguage('tr'));

it('lists the nearest first, with the distance in kilometres', () => {
  const found = nearestSpots([spot('far', 0.1), spot('near', -0.01), spot('mid', 0.02)], GIRNE, 2);
  expect(ids(found.map((one) => one.spot))).toEqual(['near', 'mid']);
  expect(found[0].km).toBeCloseTo(1.11, 2);
});

it('knows when the driver is where the lists say nothing', () => {
  expect(isCovered(GIRNE, [spot('one', 0.1)])).toBe(true);
  expect(isCovered({ latitude: 41, longitude: 29 }, [spot('one', 0.1)])).toBe(false);
});

describe('the marks', () => {
  it('leaves out one that would touch another, and the less important of the two', () => {
    // 0.001 degrees are 8 points of the screen here, and 0.01 are 80.
    const spots = [spot('garage', 0, 'repair'), spot('pump', 0.001), spot('other', 0.01)];
    expect(ids(pinsFor(spots, camera(0.1), size))).toEqual(['pump', 'other']);
  });

  it('always shows the chosen one, once', () => {
    const [chosen, pump] = [spot('garage', 0, 'repair'), spot('pump', 0.001)];
    expect(ids(pinsFor([pump, chosen], camera(0.1), size, chosen))).toEqual(['garage']);
    expect(ids(pinsFor([], camera(0.1), size, chosen))).toEqual(['garage']);
  });

  it('leaves room for the distances beside the stations', () => {
    const narrow = Math.cos((GIRNE.latitude * Math.PI) / 180);
    const east = (id: string, points: number) => ({
      ...spot(id, 0),
      longitude: GIRNE.longitude + (points * 0.1) / 800 / narrow,
    });
    const spots = [east('one', 0), east('two', 60), east('three', 115)];
    expect(ids(pinsFor(spots, camera(0.1), size))).toEqual(['one', 'two', 'three']);
    expect(ids(pinsFor(spots, camera(0.1), size, undefined, { labelled: true }))).toEqual([
      'one',
      'three',
    ]);
  });

  it('keeps clear of the tall pin of the chosen one', () => {
    const [chosen, above, below] = [spot('chosen', 0), spot('above', 0.007), spot('below', -0.007)];
    expect(ids(pinsFor([above, below], camera(0.1), size, chosen))).toEqual(['chosen', 'below']);
  });

  it('needs less room above the chosen one at night, and more beside it', () => {
    const [chosen, above] = [spot('chosen', 0), spot('above', 0.007)];
    const beside = { ...spot('beside', 0), longitude: GIRNE.longitude + 0.011 };
    const draw = (night: boolean) =>
      ids(pinsFor([above, beside], camera(0.1), size, chosen, { night }));
    expect(draw(false)).toEqual(['chosen', 'beside']);
    expect(draw(true)).toEqual(['chosen', 'above']);
  });

  it('draws none under a button, except the chosen one', () => {
    const hidden = ({ y }: { y: number }) => y < 380;
    const [low, high] = [spot('low', -0.02), spot('high', 0.02)];
    const draw = (first?: Spot) => ids(pinsFor([low, high], camera(0.1), size, first, { hidden }));
    expect(draw()).toEqual(['low']);
    expect(draw(high)).toEqual(['high', 'low']);
  });

  it('adds garages and car parks only from close up, and nothing out of sight', () => {
    const spots = [
      spot('pump', 0),
      spot('garage', 0.02, 'repair'),
      spot('parking', 0.01, 'parking'),
      spot('away', 1),
    ];
    expect(ids(pinsFor(spots, camera(0.5), size))).toEqual(['pump']);
    expect(ids(pinsFor(spots, camera(0.1), size))).toEqual(['pump', 'garage']);
    expect(ids(pinsFor(spots, camera(0.04), size))).toEqual(['pump', 'garage', 'parking']);
  });
});

it('writes a distance as short as it can be', () => {
  expect([0.012, 0.847, 0.98, 1.24, 9.96, 24.4].map(distanceText)).toEqual([
    '0 m',
    '850 m',
    '1,0 km',
    '1,2 km',
    '10 km',
    '24 km',
  ]);
  setLanguage('en');
  expect(distanceText(1.24)).toBe('1.2 km');
});

it('says whether the fuel lasts, as roads are longer than the straight line', () => {
  expect(reach(10, 200)).toBe('enough');
  expect(reach(100, 150)).toBe('close');
  expect(reach(100, 130)).toBe('short');
  expect(reach(null, 200)).toBeNull();
  expect(reach(10, undefined)).toBeNull();
  expect(reach(10, 0)).toBe('short');
});

describe('the search', () => {
  const spots = [
    spot('1', 0.02, 'repair', 'Ateş Oto Elektrik'),
    spot('2', 0.01, 'station', 'K-Pet Işık Girne'),
    spot('3', 0.03, 'station', 'Άντης'),
    spot('4', 0, 'parking', ''),
  ];
  const find = (text: string) => ids(findSpots(text, spots, GIRNE).map((one) => one.spot));

  it('needs no Turkish letters, accents, capitals or word order', () => {
    expect(find('ates')).toEqual(['1']);
    expect(find('ISIK kpet')).toEqual([]);
    expect(find('isik k-pet')).toEqual(['2']);
    expect(find('IŞIK')).toEqual(['2']);
    expect(find('αντης')).toEqual(['3']);
  });

  it('finds nothing for nothing, and only what has every word', () => {
    expect(find('  - ')).toEqual([]);
    expect(find('ates girne')).toEqual([]);
  });
});

it('sends Google only the place to go to', () => {
  const url = new URL(directionsUrl({ latitude: 35.123456, longitude: 33.3 }));
  expect(Object.fromEntries(url.searchParams)).toEqual({
    api: '1',
    travelmode: 'driving',
    destination: '35.12346,33.30000',
  });
});

it('leaves out of a name what every station is', () => {
  expect(
    ['K-Pet Kaya Ltd. Petrol İstasyonu', 'Eva Petrol', 'Akrotiri Service Station', 'Shell'].map(
      shortName,
    ),
  ).toEqual(['K-Pet Kaya', 'Eva Petrol', 'Akrotiri', 'Shell']);
  expect(shortName('Eva Petrol Station')).toBe('Eva Petrol');
  expect(shortName('Halil Hamza Benzin İstasyonu')).toBe('Halil Hamza');
  expect(shortName('Kahraman 2 Petrol')).toBe('Kahraman 2');
  expect(shortName('Petrol İstasyonu')).toBe('Petrol İstasyonu');
});

it('opens what the map shows in Google Maps, as near as it is here', () => {
  const at = { center: { latitude: 35.33301, longitude: 33.3205 }, heading: 0, pitch: 45 };
  const { searchParams } = new URL(googleMapUrl({ ...at, altitude: 7270 }));
  expect(searchParams.get('center')).toBe('35.33301,33.32050');
  expect(searchParams.get('zoom')).toBe('15');
  expect(googleMapUrl({ ...at, altitude: 1e7 })).toContain('zoom=7');
});

it('draws circles at round distances that grow with the height', () => {
  expect(rings(700)).toEqual([100, 200, 300]);
  expect(rings(1200)).toEqual([250, 500, 750]);
  expect(rings(3000)).toEqual([500, 1000, 1500]);
  expect(rings(60_000)).toEqual([10_000, 20_000, 30_000]);
});
