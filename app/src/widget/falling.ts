import { scatter, type Scene } from '../screens/scenes';

/** Points across and down the widget, whose height is 170 points. */
type Layer = {
  count: number;
  seed: number;
  opacity: number;
  /** The length of a drop, or the smallest and the largest radius of a flake. */
  drop?: number;
  flake?: [number, number];
  stroke?: number;
};

/**
 * The rain and snow of the main screen, standing still: iOS doesn't let a widget move all the time.
 * The counts are for the medium widget. widget-extension/FuelWidgets.swift has a copy: change both.
 */
const LAYERS: Partial<Record<Scene, Layer[]>> = {
  rain: [
    { count: 80, seed: 11, opacity: 0.4, drop: 11, stroke: 0.7 },
    { count: 26, seed: 29, opacity: 0.6, drop: 20, stroke: 1.1 },
  ],
  snow: [
    { count: 90, seed: 5, opacity: 0.75, flake: [0.6, 1.2] },
    { count: 34, seed: 17, opacity: 0.9, flake: [1, 2.1] },
    { count: 7, seed: 41, opacity: 0.6, flake: [2.4, 3.6] },
  ],
};

/** The paths of what falls in a widget of this size, in points. */
export function falling(scene: Scene, width: number, height: number) {
  return (LAYERS[scene] ?? []).map(({ count, seed, opacity, drop, flake, stroke }) => ({
    opacity,
    stroke,
    d: scatter(Math.round((count * width) / 364), width, height, seed)
      .map(({ x, y, size }) => {
        if (drop) {
          const length = drop * (0.6 + size * 0.8);
          return `M${x.toFixed(1)} ${y.toFixed(1)}l${(-length * 0.14).toFixed(1)} ${length.toFixed(1)}`;
        }
        const [small, large] = flake!;
        const r = Number((small + (large - small) * size * size).toFixed(1));
        return `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
      })
      .join(''),
  }));
}
