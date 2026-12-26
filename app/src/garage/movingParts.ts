import moving from './moving.json';

/** What moves or shines on a bundled photo, in its pixels (600 by 400). */
export type MovingParts = {
  /** The near and the rear wheel: hub across and down, radius, and how much wider it is drawn. */
  wheels: [Wheel, Wheel];
  /** The far and the near headlight. */
  lamps: [[number, number], [number, number]];
  roof: number;
  /** The lamps are only about where they are usually found. */
  rough?: boolean;
};
type Wheel = [x: number, y: number, radius: number, stretch: number];

const parts = moving as unknown as Record<string, MovingParts>;

export const movingParts = (id?: string): MovingParts | undefined =>
  id && Object.hasOwn(parts, id) ? parts[id] : undefined;

/** The usual places of the far and the near lamp, seen from the near hub. */
const LAMPS = [
  [-252, -89],
  [-71, -86],
];

/** For a photo that isn't in moving.json, from the wheels that were found in it. */
export function partsOfWheels(wheels: MovingParts['wheels'], mirrored: boolean): MovingParts {
  const [x, y] = wheels[0];
  const lamps = LAMPS.map(([dx, dy]) => [x + (mirrored ? -dx : dx), y + dy]);
  // The usual roof is at .16 of the height.
  return { wheels, lamps: lamps as MovingParts['lamps'], roof: 64, rough: true };
}
