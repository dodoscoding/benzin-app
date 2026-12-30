import type { Position } from '../tracking/trip';
import { away, M_PER_DEGREE, type Camera } from './driving';

type Size = { width: number; height: number };
/** The part of the screen that no button or panel covers, and how large the screen is. */
export type Free = Size & { top: number; bottom: number };

/** Apple's camera sees this much from the top to the bottom of the screen. */
const HALF_VIEW = Math.tan((15 * Math.PI) / 180);
/** How far the map leans back while nobody drives. */
const PITCH = 45;
/** Further out Apple lays it flat by itself, which would move what is on it. */
const FLAT_FROM = 0.4;
const radians = (degrees: number) => (degrees * Math.PI) / 180;

/** How much a flat map would show from this height, in degrees of latitude. */
export const shownBy = ({ altitude }: Pick<Camera, 'altitude'>) =>
  (altitude * 2 * HALF_VIEW) / M_PER_DEGREE;

/** Where places are on the screen, in points. Null for one that is behind the camera. */
export function onScreen({ center, heading, pitch, altitude }: Camera, { width, height }: Size) {
  const far = height / 2 / HALF_VIEW;
  const [turn, lean] = [radians(heading), radians(pitch)];
  const narrow = Math.cos(radians(center.latitude));
  return ({ latitude, longitude }: Position) => {
    const north = (latitude - center.latitude) * M_PER_DEGREE;
    const east = (longitude - center.longitude) * M_PER_DEGREE * narrow;
    const ahead = north * Math.cos(turn) + east * Math.sin(turn);
    const right = east * Math.cos(turn) - north * Math.sin(turn);
    const depth = altitude + ahead * Math.sin(lean);
    if (depth < altitude * 0.05) return null;
    return {
      x: width / 2 + (far * right) / depth,
      y: height / 2 - (far * ahead * Math.cos(lean)) / depth,
    };
  };
}

/** Looks at a place from the south, with it in the middle of what the buttons and the panel leave free. */
export function cameraOver(at: Position, { height, top, bottom }: Free, shown = 0.016): Camera {
  const altitude = (shown * M_PER_DEGREE) / (2 * HALF_VIEW);
  const pitch = shown < FLAT_FROM ? PITCH : 0;
  const lean = radians(pitch);
  const far = height / 2 / HALF_VIEW;
  const up = (bottom - top) / 2;
  const ahead = (up * altitude) / (far * Math.cos(lean) - up * Math.sin(lean));
  return { center: away(at, 0, -ahead), heading: 0, pitch, altitude };
}

/** Whether a place can be seen between the buttons above and the panel below. */
export function inView(at: Position, camera: Camera, { width, height, top, bottom }: Free) {
  const point = onScreen(camera, { width, height })(at);
  return (
    !!point &&
    Math.abs(point.x - width / 2) < width * 0.42 &&
    point.y > top &&
    point.y < height - bottom
  );
}
