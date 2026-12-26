// The colour picker's arithmetic. The hue is held apart from the hex colour, which loses it in
// black, white and grey.

/** Hue in degrees, saturation and brightness from 0 to 1. */
export type Hsv = { h: number; s: number; v: number };

export function hexToHsv(hex: string): Hsv {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const v = Math.max(r, g, b);
  const d = v - Math.min(r, g, b);
  const sixth = !d ? 0 : v === r ? (g - b) / d : v === g ? 2 + (b - r) / d : 4 + (r - g) / d;
  return { h: (sixth * 60 + 360) % 360, s: v ? d / v : 0, v };
}

export function hsvToHex({ h, s, v }: Hsv) {
  return (
    '#' +
    [5, 3, 1]
      .map((n) => {
        const k = (n + h / 60) % 6;
        const channel = v - v * s * Math.max(0, Math.min(k, 4 - k, 1));
        return Math.round(channel * 255)
          .toString(16)
          .padStart(2, '0');
      })
      .join('')
  );
}

const clamp = (n: number) => Math.max(0, Math.min(1, n));

/** A finger in the square, as shares from its left and top edge. */
export const shadeAt = ({ h }: Hsv, x: number, y: number): Hsv => ({
  h,
  s: clamp(x),
  v: clamp(1 - y),
});

/** A finger on the slider. It stops short of 360 degrees, which would jump back to the start. */
export const hueAt = (colour: Hsv, x: number): Hsv => ({
  ...colour,
  h: Math.min(359, clamp(x) * 360),
});

export const stepHue = (colour: Hsv, step: 1 | -1): Hsv => ({
  ...colour,
  h: (colour.h + step * 10 + 360) % 360,
});

const tenth = (n: number) => Math.round(clamp(n) * 100) / 100;

/**
 * One step lighter or darker, for a control with a single direction: up to full brightness, and
 * from there on towards white.
 */
export function stepShade({ h, s, v }: Hsv, step: 1 | -1): Hsv {
  if (step === 1 && v >= 1) return { h, s: tenth(s - 0.1), v };
  return { h, s, v: tenth(v + step * 0.1) };
}
