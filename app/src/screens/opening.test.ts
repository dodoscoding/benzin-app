import { describe, expect, it } from 'vitest';
import { barInView, openingAt } from './opening';

const screen = { width: 390, height: 844 };
const bar = { x: 22, y: 396, width: 346, height: 136 };
const at = (t: number, level: number | null = 0.68) =>
  openingAt(t, { screen, bar, level, reduced: false });
const times = Array.from({ length: 196 }, (_, i) => i / 100);

describe('the opening', () => {
  it('starts as a black full screen with the star in the middle and no liquid', () => {
    expect(at(0)).toMatchObject({
      frame: { x: 0, y: 0, width: 390, height: 844 },
      radius: 0,
      turn: 0,
      along: 844,
      across: 390,
      level: 0,
      black: 1,
      marks: 0,
      star: { x: 195, y: 422, scale: 1, opacity: 1 },
      fade: 0,
    });
    expect(at(0.2).level).toBe(0);
  });

  it('rises to the fuel level on the full screen, lifting the star', () => {
    expect(at(0.85)).toMatchObject({
      frame: { width: 390, height: 844 },
      turn: 0,
      level: 0.68,
    });
    // The surface is 270 points down the screen, and the star floats just above it.
    expect(at(0.85).star.y).toBeCloseTo(260, 0);
  });

  it('ends exactly on the tank bar, filling it from left to right, before it fades', () => {
    for (const t of [1.6, 1.75]) {
      expect(at(t)).toMatchObject({
        frame: bar,
        radius: 38,
        turn: 90,
        along: 346,
        across: 136,
        level: 0.68,
        swell: 0,
        black: 0,
        marks: 1,
        star: { opacity: 0 },
        fade: 0,
        rested: true,
      });
    }
    expect(at(1.59).rested).toBe(false);
    expect(at(1.85).fade).toBeCloseTo(0.5);
    expect(at(1.95)).toMatchObject({ fade: 1, done: true });
    expect(at(1.94).done).toBe(false);
  });

  it.each([0.68, 0.12, 1, 0])('never shows more than a level of %s, and ends on it', (level) => {
    for (const t of times) expect(at(t, level).level).toBeLessThanOrEqual(level);
    expect(at(0.85, level).level).toBe(level);
    expect(at(1.95, level).level).toBe(level);
  });

  it('keeps the star in view with a full tank', () => {
    expect(at(0.85, 1).star).toMatchObject({ y: 150, opacity: 1 });
  });

  it('rises to half and drains into an empty bar when the level is unknown', () => {
    expect(at(0.85, null).level).toBe(0.5);
    expect(at(1.4, null).level).toBe(0);
    expect(at(1.6, null)).toMatchObject({ frame: bar, level: 0, marks: 1 });
  });

  it('only fades where there is no tank bar to land on', () => {
    const plain = (t: number, level: number | null = 0.68) =>
      openingAt(t, { screen, bar: null, level, reduced: false });
    for (const t of times) {
      expect(plain(t)).toMatchObject({
        frame: { width: 390, height: 844 },
        turn: 0,
        marks: 0,
      });
    }
    expect(plain(0.85)).toMatchObject({ fade: 0, rested: true });
    expect(plain(1.15)).toMatchObject({ fade: 1, done: true });
    // An unknown level drains first.
    expect(plain(1.4, null)).toMatchObject({ level: 0, fade: 0 });
    expect(plain(1.7, null).done).toBe(true);
  });

  it('holds the star still for 0.6 seconds and fades with Reduce Motion', () => {
    const still = (t: number) => openingAt(t, { screen, bar, level: 0.68, reduced: true });
    for (const t of [0, 0.3, 0.6]) {
      expect(still(t)).toMatchObject({
        frame: { x: 0, y: 0, width: 390, height: 844 },
        level: 0,
        black: 1,
        star: { x: 195, y: 422, scale: 1, tilt: 0, opacity: 1 },
        fade: 0,
      });
    }
    expect(still(0.75).fade).toBeCloseTo(0.5);
    expect(still(0.9)).toMatchObject({ fade: 1, rested: true, done: true });
  });
});

describe('the tank bar to land on', () => {
  it('has to be fully in view', () => {
    expect(barInView(bar, screen)).toBe(true);
    // Larger text pushed it down, partly behind the home indicator or off the screen.
    expect(barInView({ ...bar, y: 690 }, screen)).toBe(false);
    expect(barInView({ ...bar, y: 900 }, screen)).toBe(false);
    expect(barInView({ ...bar, y: -10 }, screen)).toBe(false);
    // Not laid out yet.
    expect(barInView({ x: 0, y: 0, width: 0, height: 0 }, screen)).toBe(false);
  });
});
