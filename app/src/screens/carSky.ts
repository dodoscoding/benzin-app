import { hexToHsv, hsvToHex } from '../garage/colour';
import { lightAt, skies } from './daylight';
import type { Scene } from './scenes';

/** From the top to the bottom, as in `skies`. White is readable on each of them. */
export type SkyColours = readonly [string, string, string];

/** Under the car on the main screen: the sky of its road, or of the time of day without a road. */
export function skyUnder(scene: Scene, now: number): SkyColours {
  if (scene === 'plain') return skies[lightAt(now)];
  if (scene === 'sunny') return skies.day;
  if (scene === 'overcast') return skies.night;
  if (scene === 'sunrise' || scene === 'sunset' || scene === 'night') return skies[scene];
  return skies.muted;
}

/** Behind the other cars: a dusk in the car's own colour. Grey, white and black cars get a blue one. */
export function skyFor(paint?: string): SkyColours {
  const { h, s, v } = hexToHsv(paint ?? '#808080');
  // Next to black, the hue is only a trace.
  const colourful = s > 0.25 && v > 0.2;
  const shade = (sat: number, bright: number) =>
    hsvToHex({ h: colourful ? h : 216, s: sat, v: bright });
  return colourful
    ? [shade(0.7, 0.2), shade(0.68, 0.33), shade(0.62, 0.44)]
    : [shade(0.5, 0.2), shade(0.42, 0.33), shade(0.36, 0.45)];
}
