import type { Fuel } from 'fuel-engine';

// The arc of the approved prototype, in the dial's 300 x 250 drawing.
const radius = 134;
const half = Math.asin(107 / radius);
const centre = { x: 150, y: 235 - radius * Math.cos(half) };
const sweep = 2 * Math.PI - 2 * half;
export const arc = `M43 235 A${radius} ${radius} 0 1 1 257 235`;
export const arcLength = radius * sweep;

/** Where the arcs and the mark stand, as parts of the tank. */
export type Levels = { lowest: number; level: number; highest: number };
export const emptyLevels: Levels = { lowest: 0, level: 0, highest: 0 };
export const glideMs = 900;

/** Null when the level is unknown: only the empty arc is drawn then. */
export function dialLevels(fuel: Fuel | null, tankLitres: number): Levels | null {
  if (!fuel) return null;
  return {
    lowest: fuel.lowest / tankLitres,
    level: fuel.litres / tankLitres,
    highest: fuel.highest / tankLitres,
  };
}

/** What the dial shows, `ms` after it began to move from one set of levels to another. */
export function glide(from: Levels, to: Levels, ms: number): Levels {
  const there = from.lowest === to.lowest && from.level === to.level && from.highest === to.highest;
  if (there || ms >= glideMs) return to;
  const done = 1 - (1 - ms / glideMs) ** 3;
  const between = (a: number, b: number) => a + (b - a) * done;
  return {
    lowest: between(from.lowest, to.lowest),
    level: between(from.level, to.level),
    highest: between(from.highest, to.highest),
  };
}

/** The dash lengths of the two arcs and the line of the mark. */
export function dialPlaces({ lowest, level, highest }: Levels) {
  const angle = Math.PI / 2 + half + sweep * level;
  const x = (r: number) => centre.x + r * Math.cos(angle);
  const y = (r: number) => centre.y + r * Math.sin(angle);
  const inner = radius - 10;
  const outer = radius + 10;
  return {
    solid: arcLength * lowest,
    faded: arcLength * highest,
    mark: { x1: x(inner), y1: y(inner), x2: x(outer), y2: y(outer) },
  };
}
