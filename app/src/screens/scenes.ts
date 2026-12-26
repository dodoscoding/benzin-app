import { type Text } from '../i18n';

/** The roads behind the car on the main screen. 'plain' is the screen without one. */
export const SCENES = ['sunset', 'rain', 'snow', 'night', 'plain'] as const;
export type Scene = (typeof SCENES)[number];

/** A scene with a road. */
export type Road = Exclude<Scene, 'plain'>;

export const SCENE_NAMES: Record<Scene, Text> = {
  sunset: 'Gün batımı',
  rain: 'Yağmurlu yol',
  snow: 'Karlı yol',
  night: 'Yıldızlı gece',
  plain: 'Sade',
};

/** The stored choice. Anything unknown, also nothing, gives the first scene. */
export const sceneFrom = (stored: string | null): Scene =>
  SCENES.find((scene) => scene === stored) ?? SCENES[0];

export type Flake = { x: number; y: number; size: number; opacity: number };

/**
 * Drops or flakes spread over one tile. Always the same ones, so a redraw doesn't make them jump.
 */
export function scatter(count: number, width: number, height: number, seed: number): Flake[] {
  let state = seed;
  const random = () => (state = (state * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: count }, () => ({
    x: random() * width,
    y: random() * height,
    size: random(),
    opacity: 0.35 + random() * 0.65,
  }));
}
