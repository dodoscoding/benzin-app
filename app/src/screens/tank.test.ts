import { describe, expect, it } from 'vitest';
import { amountLeft, bubble, createLiquid, settled, step, wave } from './tank';

describe('where the amount stands in the tank', () => {
  it('is inside the fuel when it fits there with the handle', () => {
    expect(amountLeft(200, 346, 100, true)).toBe(24);
    expect(amountLeft(160, 346, 100, true)).toBe(24);
  });
  it('is beside the surface when it does not fit, further out past the handle of short fuel', () => {
    expect(amountLeft(159, 346, 100, true)).toBe(177);
    expect(amountLeft(36, 346, 100, true)).toBe(54);
    expect(amountLeft(35, 346, 100, true)).toBe(65);
  });
  it('never goes past the right end, or off the left one', () => {
    expect(amountLeft(240, 300, 200, true)).toBe(86);
    expect(amountLeft(100, 150, 200, true)).toBe(0);
  });
  it('moves inside at the same level without a handle, but stands closer to short fuel', () => {
    expect(amountLeft(160, 346, 100, false)).toBe(24);
    expect(amountLeft(159, 346, 100, false)).toBe(177);
    expect(amountLeft(10, 346, 100, false)).toBe(28);
  });
  it('stands at the left of an empty tank', () => {
    expect(amountLeft(0, 346, 100, false)).toBe(18);
    expect(amountLeft(0, 346, 100, true)).toBe(30);
  });
});

describe('a finger on the tank bar', () => {
  const resting = () => {
    const liquid = createLiquid();
    liquid.fraction = 0.68;
    return liquid;
  };
  it('makes bubbles without waving the surface or changing the level', () => {
    const liquid = resting();
    const surface = wave(liquid, 346, 0, false, 0);
    bubble(liquid, 346, 70, 60, 5);
    expect(liquid.drops).toHaveLength(1);
    for (let i = 0; i < 600; i++) {
      step(liquid, 0.68, i / 60);
      expect(wave(liquid, 346, i / 60, false, 0)).toBe(surface);
    }
    expect(liquid.fraction).toBe(0.68);
    expect(liquid.drops).toHaveLength(0);
    expect(settled(liquid)).toBe(true);
  });
  it('says whether there is a new bubble to draw, and makes none beyond the fuel', () => {
    const liquid = resting();
    expect(bubble(liquid, 346, 300, 60, 5)).toBe(false);
    expect(liquid.drops).toHaveLength(0);
    expect(settled(liquid)).toBe(true);
    expect(bubble(liquid, 346, 70, 60, 5)).toBe(true);
  });
});
