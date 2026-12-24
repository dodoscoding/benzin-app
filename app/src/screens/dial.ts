import type { Fuel } from 'fuel-engine';

// The arc of the approved prototype, in the dial's 300 x 250 drawing.
const radius = 134;
const half = Math.asin(107 / radius);
const centre = { x: 150, y: 235 - radius * Math.cos(half) };
const sweep = 2 * Math.PI - 2 * half;
export const arc = `M43 235 A${radius} ${radius} 0 1 1 257 235`;
export const arcLength = radius * sweep;

/** The dash lengths of the two arcs and the line of the mark, for levels as parts of the tank. */
function place(lowest: number, level: number, highest: number) {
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

/** Null when the level is unknown: only the empty arc is drawn then. */
export function dialPlaces(fuel: Fuel | null, tankLitres: number) {
  if (!fuel) return null;
  return place(fuel.lowest / tankLitres, fuel.litres / tankLitres, fuel.highest / tankLitres);
}
