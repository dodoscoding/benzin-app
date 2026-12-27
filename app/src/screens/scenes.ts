import { type Text } from '../i18n';

/** The scenes that the driver can choose. 'plain' is the screen without a road. */
const CHOSEN = [
  'sunny',
  'sunrise',
  'sunset',
  'cloudy',
  'fog',
  'rain',
  'snow',
  'night',
  'plain',
] as const;
/** What is behind the car on the main screen. An overcast night only comes with the weather. */
export const SCENES = [...CHOSEN, 'overcast'] as const;
export type Scene = (typeof SCENES)[number];

/** What the driver can choose: one scene, or the one that fits the weather and the time of day. */
export const CHOICES = ['auto', ...CHOSEN] as const;
export type Choice = (typeof CHOICES)[number];

/** A scene with a road. */
export type Road = Exclude<Scene, 'plain'>;

export const SCENE_NAMES: Record<Choice, Text> = {
  auto: 'Havaya göre',
  sunny: 'Güneşli yol',
  sunrise: 'Gün doğumu',
  sunset: 'Gün batımı',
  cloudy: 'Bulutlu yol',
  fog: 'Sisli yol',
  rain: 'Yağmurlu yol',
  snow: 'Karlı yol',
  night: 'Yıldızlı gece',
  plain: 'Sade',
};

/** The stored choice. Anything unknown, also nothing, gives the sunset. */
export const choiceFrom = (stored: string | null): Choice =>
  CHOICES.find((choice) => choice === stored) ?? 'sunset';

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
