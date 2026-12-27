// The colours that setup takes from the car, and how strongly they lie behind it.
import { makeOf } from './makes';

export function toneOf(
  {
    step,
    found,
    model,
    colour,
  }: {
    step: number;
    /** The models that the search on the first step has found. */
    found: string[];
    model?: string;
    /** The paint of the photo that is shown. */
    colour?: string;
  },
  neutral: string,
) {
  if (step === 1) {
    const make = makeOf(found[0]);
    return make && found.every((name) => makeOf(name) === make) ? make.colour : neutral;
  }
  return colour ?? makeOf(model)?.colour ?? neutral;
}

/** A colour laid over another one, both as #rrggbb. */
export function mix(colour: string, ground: string, share: number) {
  return (
    '#' +
    [1, 3, 5]
      .map((i) => {
        const [over, under] = [colour, ground].map((hex) => parseInt(hex.slice(i, i + 2), 16));
        return Math.round(under + (over - under) * share)
          .toString(16)
          .padStart(2, '0');
      })
      .join('')
  );
}

/** The tone for a logo or an icon, lifted off the dark panel. */
export const readable = (tone: string, dark: boolean) => (dark ? mix('#ffffff', tone, 0.4) : tone);

/** The accent for a link, which may lie on the glow: a little closer to the text's colour. */
export const linkColour = (c: { accent: string; text: string }) => mix(c.text, c.accent, 0.2);

/** The tone where no car gives one. */
export const NEUTRAL = '#8b98a8';
/** The glow's opacity at the top edge, as strong as muted text on any tone allows. */
export const GLOW = { light: 0.14, dark: 0.24 };
/** The share of the glow left where the page begins, the highest that muted text stands. */
export const TEXT_GLOW = 0.78;
/** The band's opacity at the floor. No text stands on it. */
export const BAND = 0.5;
/** A make's colour behind its tile, from the top to the bottom, and behind its badge. */
export const TILE = { from: 0.14, till: 0.38 };
export const BADGE = 0.16;
/** How much of the tone the chips of the newest and the oldest year have. */
export const CHIP = { newest: 0.3, oldest: 0.06 };

/** The share of a year's chip, where the years run from the newest. */
export const chipShare = (index: number, count: number) =>
  CHIP.newest - ((CHIP.newest - CHIP.oldest) * index) / Math.max(1, count - 1);
