import { describe, expect, it } from 'vitest';
import {
  curtainLevel,
  exampleFuel,
  stepDone,
  roadCar,
  turnedOnRoad,
  driveTicks,
  fillTicks,
  filledShare,
  pumpedByVoice,
  driveTo,
  driveShare,
  tickTimes,
} from './tutorialExample';

const car = { tankLitres: 50, averageConsumption: 7.2 };

describe('the example fuel', () => {
  it('starts at half a tank, with the range of the driver’s own car', () => {
    expect(exampleFuel(car, 0.5)).toEqual({
      full: false,
      litres: 25,
      km: 350,
      low: false,
      level: 'Seviye tahmini',
    });
  });

  it('has a quarter left at the station, and is exact only when full', () => {
    expect(exampleFuel(car, 0.25)).toMatchObject({ litres: 12.5, km: 170 });
    expect(exampleFuel(car, 0.99)).toMatchObject({ full: false, level: 'Seviye tahmini' });
    expect(exampleFuel(car, 1)).toMatchObject({
      full: true,
      litres: 50,
      km: 690,
      level: 'Seviye kesin',
    });
  });

  it('is low under the same limit as on the main screen', () => {
    expect(exampleFuel({ tankLitres: 30, averageConsumption: 10 }, 0.25)).toMatchObject({
      km: 80,
      low: true,
    });
  });
});

describe('driving to the station', () => {
  it('only goes forward', () => {
    expect(driveTo(0, 0.4)).toBe(0.4);
    expect(driveTo(0.4, 0.2)).toBe(0.4);
    expect(driveTo(0.4, -1)).toBe(0.4);
    expect(driveTo(0.4, 7)).toBe(1);
  });

  it('arrives in ten steps, as with VoiceOver, despite rounding', () => {
    let at = 0;
    for (let i = 0; i < 9; i++) at = driveTo(at, at + 0.1);
    expect(at).toBeLessThan(1);
    expect(driveTo(at, at + 0.1)).toBe(1);
  });

  it('uses fuel from half a tank down to a quarter', () => {
    expect(driveShare(0)).toBe(0.5);
    expect(driveShare(0.5)).toBe(0.375);
    expect(driveShare(1)).toBe(0.25);
  });
});

describe('filling up', () => {
  it('takes two and a half seconds from the station to full', () => {
    expect(filledShare(0.25, 0)).toBe(0.25);
    expect(filledShare(0.25, 1000)).toBeCloseTo(0.55);
    expect(filledShare(0.25, 2500)).toBe(1);
    expect(filledShare(0.25, 60_000)).toBe(1);
  });

  it('goes on from where letting go paused it', () => {
    expect(filledShare(0.55, 1500)).toBe(1);
  });

  it('adds a quarter of the tank with each VoiceOver activation', () => {
    expect(pumpedByVoice(0.25)).toBe(0.5);
    expect(pumpedByVoice(0.5)).toBe(0.75);
    expect(pumpedByVoice(0.75)).toBe(1);
    expect(pumpedByVoice(1)).toBe(1);
  });
});

describe('the ticks', () => {
  it('are 18 over the whole drive, however fast it goes', () => {
    expect(driveTicks(0, 1)).toBe(18);
    let slow = 0;
    let at = 0;
    for (let i = 0; i < 10; i++) {
      const to = driveTo(at, at + 0.1);
      slow += driveTicks(at, to);
      at = to;
    }
    expect(slow).toBe(18);
    expect(driveTicks(0.5, 0.5)).toBe(0);
  });

  it('grow stronger over a fill, and full is a success', () => {
    expect(fillTicks(0.25, 1)).toEqual([
      ...Array(4).fill('light'),
      ...Array(5).fill('medium'),
      ...Array(5).fill('strong'),
      'full',
    ]);
  });

  it('depend on the level only, however it was poured', () => {
    const small: string[] = [];
    for (let at = 0.25; at < 1; at = filledShare(at, 50)) {
      small.push(...fillTicks(at, filledShare(at, 50)));
    }
    expect(small).toEqual(fillTicks(0.25, 1));
    expect(fillTicks(1, 1)).toEqual([]);
  });
});

describe('moving on', () => {
  it('waits for the station in step 1 and a full tank in step 2', () => {
    expect(stepDone(0, 0.99, 0.25)).toBe(false);
    expect(stepDone(0, 1, 0.25)).toBe(true);
    expect(stepDone(1, 1, 0.99)).toBe(false);
    expect(stepDone(1, 1, 1)).toBe(true);
    expect(stepDone(2, 1, 1)).toBe(true);
  });
});

describe('the car on the road', () => {
  const stance = { left: { x: 0.2, y: 0.8 }, near: { x: 0.5, y: 0.8 }, right: { x: 0.8, y: 0.8 } };

  it('stands with its wheels on the road and stops short of the right edge', () => {
    // A drawing is half the road wide, with the bottom of the picture 26 points up.
    expect(roadCar({ width: 400, height: 200 }, 0.25)).toEqual({
      width: 200,
      height: 50,
      top: 124,
      start: 20,
      stop: 160,
    });
    // A photo is wider, as it has a margin around the car.
    expect(roadCar({ width: 400, height: 250 }, 0.5, 0.8)).toEqual({
      width: 248,
      height: 124,
      top: 124.8,
      start: 8,
      stop: 144,
    });
  });

  it('faces right: the drawing and most photos look left', () => {
    expect(turnedOnRoad()).toBe(true);
    expect(turnedOnRoad(stance)).toBe(true);
    // This one's long side is on the left, so it looks right already.
    expect(turnedOnRoad({ ...stance, left: { x: 0.2, y: 0.65 }, right: { x: 0.8, y: 0.75 } })).toBe(
      false,
    );
  });
});

describe('the haptic queue', () => {
  it('plays ticks that are due at once 50 ms apart, as iOS drops a burst', () => {
    expect(tickTimes(3, 1000, 0)).toEqual([1000, 1050, 1100]);
    // Behind the ones still waiting.
    expect(tickTimes(2, 1020, 1100)).toEqual([1150, 1200]);
    expect(tickTimes(0, 1000, 0)).toEqual([]);
  });
});

describe('the liquid between the welcome screen and the car form', () => {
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
