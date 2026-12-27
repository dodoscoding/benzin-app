import { RADIUS } from './tank';

/** A rectangle in the window, in points. */
export type Box = { x: number; y: number; width: number; height: number };
type Size = { width: number; height: number };

/** However the opening goes, it is gone after this. */
export const LIMIT_SECONDS = 3;
/** The tank bar is measured until here, where the screen starts to shrink onto it. */
export const SHRINK_AT = 0.85;

const part = (t: number, from: number, to: number) =>
  Math.min(1, Math.max(0, (t - from) / (to - from)));
const mix = (from: number, to: number, p: number) => from + (to - from) * p;
const out = (p: number) => 1 - (1 - p) ** 3;
const inOut = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2);

/**
 * Whether the opening can land on the tank bar: laid out, and clear of the screen's edges and of
 * the home indicator, which larger text can push it under.
 */
export function barInView({ x, y, width, height }: Box, screen: Size) {
  return (
    width > 0 &&
    height > 0 &&
    x >= 0 &&
    y >= 0 &&
    x + width <= screen.width &&
    y + height <= screen.height - 34
  );
}

/**
 * The whole opening, t seconds after it started. `level` is the tank's, null when unknown. Without
 * a `bar` to land on, the full screen only fades.
 */
export function openingAt(
  t: number,
  {
    screen,
    bar,
    level,
    reduced,
  }: { screen: Size; bar: Box | null; level: number | null; reduced: boolean },
) {
  const m = bar && !reduced ? inOut(part(t, SHRINK_AT, 1.6)) : 0;
  const to = bar ?? { x: 0, y: 0, ...screen };
  const frame = {
    x: mix(0, to.x, m),
    y: mix(0, to.y, m),
    width: mix(screen.width, to.width, m),
    height: mix(screen.height, to.height, m),
  };
  // The liquid turns a quarter inside the frame, from filling upwards to filling to the right.
  const turn = 90 * m;
  const sin = m === 1 ? 1 : Math.sin((turn * Math.PI) / 180);
  const cos = m === 1 ? 0 : Math.cos((turn * Math.PI) / 180);

  const rise = out(part(t, 0.2, 0.85));
  // An unknown level rises to half and drains away again.
  const liquid = reduced ? 0 : level === null ? 0.5 * rise * (1 - part(t, 0.9, 1.4)) : level * rise;

  // Where the movement is over, and when the fade starts and how long it takes.
  const [rest, fadeAt, fadeFor] = reduced
    ? [0.9, 0.6, 0.3]
    : bar
      ? [1.6, 1.75, 0.2]
      : level === null
        ? [1.4, 1.4, 0.3]
        : [0.85, 0.85, 0.3];
  // Rounded, as 0.85 + 0.3 is a little more than 1.15.
  const fade = part(Math.round(t * 1e6) / 1e6, fadeAt, Math.round((fadeAt + fadeFor) * 1e6) / 1e6);

  // The star floats just above the surface once that reaches it, but never leaves the screen.
  const float = Math.min(0, Math.max(150, screen.height * (1 - liquid) - 10) - screen.height / 2);

  return {
    frame,
    radius: mix(0, RADIUS, m),
    turn,
    /** The frame's extent in the direction the liquid fills, and across it. */
    along: frame.width * sin + frame.height * cos,
    across: frame.width * cos + frame.height * sin,
    level: liquid,
    /** How much of the springs' swinging shows: more on the full screen, none on the bar. */
    swell: mix(2.2, 1, m) * (1 - part(t, 1.3, 1.6)),
    /** The black over the bar's own background. */
    black: 1 - part(m, 0.35, 1),
    marks: part(m, 0.75, 1),
    star: {
      x: frame.x + frame.width / 2,
      y: frame.y + frame.height / 2 + float * (1 - m),
      scale: mix(1, 0.4, m),
      /** In radians: it rocks a little while it floats. */
      tilt: reduced ? 0 : Math.sin(t * 4) * 0.05 * part(t, 0.6, 0.9),
      opacity: 1 - part(m, 0.25, 0.6),
    },
    fade,
    rested: t >= rest,
    done: fade === 1,
  };
}
