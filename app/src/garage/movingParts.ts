import moving from './moving.json';

/** What moves or shines on a bundled photo, in its pixels (600 by 400). */
export type MovingParts = {
  /** The near and the rear wheel: hub across and down, radius, and how much wider it is drawn. */
  wheels: [Wheel, Wheel];
  /** The far and the near headlight. */
  lamps: [[number, number], [number, number]];
  roof: number;
};
type Wheel = [x: number, y: number, radius: number, stretch: number];

const parts = moving as unknown as Record<string, MovingParts>;

export const movingParts = (id?: string): MovingParts | undefined =>
  id && Object.hasOwn(parts, id) ? parts[id] : undefined;
