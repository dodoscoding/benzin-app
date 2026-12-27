import { describe, expect, it } from 'vitest';
import { amountLeft } from './tank';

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
