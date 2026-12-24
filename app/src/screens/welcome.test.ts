import { describe, expect, it } from 'vitest';
import { restLevel, welcomeLevel } from './welcome';

describe('the liquid on the welcome screen', () => {
  it('starts below the screen, rises and comes to rest after about 1.3 seconds', () => {
    expect(welcomeLevel(0, 0.2)).toBe(0);
    expect(welcomeLevel(0.35, 0.2)).toBe(0);
    expect(welcomeLevel(0.775, 0.2)).toBeCloseTo(0.175);
    expect(welcomeLevel(1.25, 0.2)).toBeCloseTo(0.2);
    expect(welcomeLevel(60, 0.2)).toBeCloseTo(0.2);
  });

  it('rests with its surface above the button, on the smallest iPhone too', () => {
    // The space over the button starts 533 points down a screen 667 points high.
    expect(restLevel(667, 533)).toBeCloseTo(0.165, 3);
    // Larger text makes the button taller, and the liquid rises with it.
    expect(restLevel(667, 467)).toBeCloseTo(0.264, 3);
  });
});
