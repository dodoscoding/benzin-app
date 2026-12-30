import { describe, expect, it } from 'vitest';
import type { SavedPlace } from '../places/visits';
import { endKinds, marksFor } from './marks';

const at = (latitude: number, longitude: number) => ({ latitude, longitude });
const place = (kind: SavedPlace['kind'], latitude: number, longitude: number): SavedPlace => ({
  id: latitude,
  kind,
  name: null,
  latitude,
  longitude,
});
/** 18 km to the east. */
const road = [at(35.2, 33.3), at(35.2, 33.5)];
const region = { latitude: 35.2, longitude: 33.4, latitudeDelta: 0.12, longitudeDelta: 0.24 };
const marks = (places: SavedPlace[], listed: [number, number][], apart = 0.05) =>
  marksFor([road], region, { places, listed, apart });

describe('marksFor', () => {
  it('finds the stations along the road, also far from its recorded points', () => {
    expect(
      marks(
        [],
        [
          [35.2008, 33.4],
          [35.203, 33.35],
        ],
      ),
    ).toEqual([{ kind: 'station', latitude: 35.2008, longitude: 33.4 }]);
  });
  it("shows the driver's places in the region, whether or not the road passes them", () => {
    const [school, away] = [place('school', 35.23, 33.4), place('work', 34.7, 33)];
    expect(marks([school, away], []).map(({ kind }) => kind)).toEqual(['school']);
  });
  it('leaves out what would lie on an end of the road, or on another mark', () => {
    const own = [place('home', 35.2, 33.301), place('work', 35.2, 33.4)];
    expect(marks(own, [[35.2, 33.402]]).map(({ kind }) => kind)).toEqual(['work']);
    expect(marks(own, [[35.2, 33.402]], 0.001)).toHaveLength(3);
  });
});

it('knows the own places at the ends of a road', () => {
  const home = place('home', 35.2005, 33.3);
  expect(endKinds(road, [home])).toEqual(['home', undefined]);
  expect(endKinds([], [home])).toEqual([undefined, undefined]);
});
