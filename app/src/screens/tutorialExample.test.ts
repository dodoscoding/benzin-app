import { describe, expect, it } from 'vitest';
import {
  curtainLevel,
  drivenTo,
  drivePosition,
  driveTravel,
  savedTrip,
  ticksBetween,
  tickTimes,
} from './tutorialExample';

describe('driving the example car', () => {
  it('shows about 470 km at the start', () => {
    expect(drivenTo(0)).toEqual({ distance: 0, km: 470 });
  });

  it('lowers the range on the way, rounded as on the main screen', () => {
    expect(drivenTo(0.5)).toEqual({ distance: 90, km: 380 });
  });

  it('ends 180 km further', () => {
    expect(drivenTo(1)).toEqual({ distance: 180, km: 290 });
  });

  it('follows the finger between the two ends of the road, back and forth', () => {
    expect(drivePosition(0, 50, 100)).toBe(0.5);
    expect(drivePosition(0.5, -20, 100)).toBeCloseTo(0.3);
    expect(drivePosition(0.5, 80, 100)).toBe(1);
    expect(drivePosition(0.5, -80, 100)).toBe(0);
  });

  it('keeps the whole car on the road, also on the smallest iPhone', () => {
    expect(driveTravel(390)).toEqual({ car: 234, travel: 112 });
    expect(driveTravel(375)).toEqual({ car: 225, travel: 106 });
    expect(driveTravel(440)).toEqual({ car: 236, travel: 160 });
  });
});

describe('the trip on letting go', () => {
  it('is saved with its distance', () => {
    expect(savedTrip(0.5, null)).toBe(90);
    expect(savedTrip(1, 90)).toBe(180);
  });

  it('is not saved when the car hardly moved, or stands where the last one ended', () => {
    expect(savedTrip(0, null)).toBeNull();
    expect(savedTrip(0.02, null)).toBeNull(); // 4 km
    expect(savedTrip(0.5, 90)).toBeNull();
  });
});

describe('the ticks', () => {
  it('are one for every 10 km the range drops, none on the way back up', () => {
    expect(ticksBetween(470, 470)).toBe(0);
    expect(ticksBetween(470, 460)).toBe(1);
    expect(ticksBetween(380, 390)).toBe(0);
  });

  it('are the same for a slow and a fast drag', () => {
    let slow = 0;
    for (let d = 1; d <= 180; d++) {
      slow += ticksBetween(drivenTo((d - 1) / 180).km, drivenTo(d / 180).km);
    }
    expect(slow).toBe(18);
    expect(ticksBetween(drivenTo(0).km, drivenTo(1).km)).toBe(18);
  });

  it('that are due at once are played 50 ms apart, as iOS drops a burst', () => {
    expect(tickTimes(3, 1000, 0)).toEqual([1000, 1050, 1100]);
    // Behind the ones still waiting.
    expect(tickTimes(2, 1020, 1100)).toEqual([1150, 1200]);
    expect(tickTimes(0, 1000, 0)).toEqual([]);
  });
});

describe('the liquid between the welcome screen and the tutorial', () => {
  it('rises over the whole screen and drains off within about a second', () => {
    expect(curtainLevel(0)).toBeLessThanOrEqual(0);
    // Above 1 by more than the waves, so nothing shows while the page changes underneath.
    expect(curtainLevel(0.4)).toBeCloseTo(1.1);
    expect(curtainLevel(0.45)).toBeCloseTo(1.1);
    expect(curtainLevel(0.715)).toBeCloseTo(0.5);
    expect(curtainLevel(0.95)).toBeLessThanOrEqual(-0.1);
    expect(curtainLevel(1)).toBeLessThanOrEqual(-0.1);
  });
});
