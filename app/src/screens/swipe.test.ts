import { describe, expect, it } from 'vitest';
import { swipeTarget } from './swipe';

const cars = [3, 7, 9];
const width = 400;

describe('swipeTarget', () => {
  it('leads left to the next car and right to the previous one', () => {
    expect(swipeTarget(-200, 0, width, cars, 7)).toBe(9);
    expect(swipeTarget(200, 0, width, cars, 7)).toBe(3);
  });

  it('wraps around at both ends', () => {
    expect(swipeTarget(-200, 0, width, cars, 9)).toBe(3);
    expect(swipeTarget(200, 0, width, cars, 3)).toBe(9);
  });

  it('leads to the other of two cars both ways', () => {
    expect(swipeTarget(-200, 0, width, [3, 7], 3)).toBe(7);
    expect(swipeTarget(200, 0, width, [3, 7], 3)).toBe(7);
  });

  it('puts the car back after a short, slow drag', () => {
    expect(swipeTarget(-119, -0.4, width, cars, 7)).toBeNull();
    expect(swipeTarget(120, 0, width, cars, 7)).toBe(3);
    expect(swipeTarget(0, 2, width, cars, 7)).toBeNull();
  });

  it('changes the car after a short, fast flick', () => {
    expect(swipeTarget(-30, -0.5, width, cars, 7)).toBe(9);
    expect(swipeTarget(30, 1.2, width, cars, 7)).toBe(3);
  });

  it('puts the car back when the finger flicks back', () => {
    expect(swipeTarget(-200, 0.8, width, cars, 7)).toBeNull();
    expect(swipeTarget(30, -0.8, width, cars, 7)).toBeNull();
  });

  it('has nowhere to go with one car or an open car that is missing', () => {
    expect(swipeTarget(-200, -2, width, [7], 7)).toBeNull();
    expect(swipeTarget(-200, -2, width, cars, 4)).toBeNull();
    expect(swipeTarget(-200, -2, width, cars, undefined)).toBeNull();
  });
});
