import { describe, expect, it } from 'vitest';
import {
  bobAt,
  driveOn,
  lampPulse,
  lampsAt,
  nightAt,
  PICTURE,
  project,
  rolled,
  roadPaths,
  pumpDisplay,
  stationLayer,
  stationLight,
  toneAt,
  TRIP,
  views,
  wheelTransform,
} from './roadTrip';

describe('the camera of the garage photos', () => {
  it('puts the near wheels on the wheel line, in the middle', () => {
    const near = project(views.photo, 0, 0);
    expect(near.x).toBe(603);
    expect(near.y).toBeCloseTo(1287.8, 1);
    expect(near.z).toBeCloseTo(11.6);
    expect(project(views.side, 0, 0).y).toBeCloseTo(1289.9, 1);
  });

  it('sees along the car to the right, and up from the road', () => {
    expect(project(views.side, 2, 0).x).toBeCloseTo(1100.7, 1);
    const up = project(views.photo, 1, 0, 1.06);
    expect(up.x).toBeCloseTo(778.6, 1);
    expect(up.y).toBeCloseTo(949);
  });

  it('keeps what is behind it just ahead', () => {
    expect(project(views.photo, -20, 0).z).toBe(1.2);
  });
});

describe('driving', () => {
  const frame = 1 / 60;

  it('pulls away while the button is held', () => {
    const { s, v } = driveOn({ s: 0, v: 0 }, true, frame);
    expect(v).toBeCloseTo(0.475);
    expect(s).toBeCloseTo(0.007917, 5);
  });

  it('goes the same way at a slow frame rate', () => {
    let fast = { s: 0, v: 0 };
    for (let i = 0; i < 6; i++) fast = driveOn(fast, true, frame);
    const slow = driveOn({ s: 0, v: 0 }, true, 0.1);
    expect(slow.v).toBeCloseTo(2.6777, 3);
    expect(slow.s).toBeCloseTo(fast.s, 9);
    expect(slow.v).toBeCloseTo(fast.v, 9);
  });

  it('rolls out when the button is let go, and then stands', () => {
    let drive = { s: 10, v: 10 };
    drive = driveOn(drive, false, frame);
    expect(drive.v).toBeCloseTo(9.7333, 3);
    for (let i = 0; i < 600; i++) drive = driveOn(drive, false, frame);
    expect(drive.v).toBe(0);
    expect(drive.s).toBeGreaterThan(15);
    expect(drive.s).toBeLessThan(17);
    expect(driveOn({ s: 20, v: 0 }, false, 0.1)).toEqual({ s: 20, v: 0 });
  });

  it('covers the last metres by itself and stops at the station', () => {
    let drive = { s: 70, v: 4 };
    let top = 0;
    for (let i = 0; i < 600; i++) {
      drive = driveOn(drive, false, frame);
      top = Math.max(top, drive.v);
    }
    expect(drive).toEqual({ s: 78, v: 0 });
    expect(top).toBeLessThan(10);
    expect(driveOn(drive, true, 0.1)).toEqual({ s: 78, v: 0 });
  });

  it('gets there from the start within seven seconds of holding', () => {
    let drive = { s: 0, v: 0 };
    let seconds = 0;
    while (drive.s < TRIP && seconds < 20) {
      drive = driveOn(drive, true, frame);
      seconds += frame;
    }
    expect(seconds).toBeGreaterThan(4);
    expect(seconds).toBeLessThan(7);
  });
});

describe('the light over the way', () => {
  it('turns from sunset into night', () => {
    expect(nightAt(0.12)).toBe(0);
    expect(nightAt(0.42)).toBeCloseTo(0.5);
    expect(nightAt(0.72)).toBe(1);
  });

  it('switches the headlights on at dusk', () => {
    expect(lampsAt(0.25)).toBe(0);
    expect(lampsAt(0.425)).toBeCloseTo(0.5);
    expect(lampsAt(1)).toBe(1);
  });

  it('brings the station’s light in over the last metres', () => {
    expect(stationLight(52)).toBe(0);
    expect(stationLight(63.5)).toBeCloseTo(0.5);
    expect(stationLight(75)).toBe(1);
  });

  it('tones the car like its surroundings', () => {
    expect(toneAt(0, 0, 0)).toBe('#efc9b3');
    expect(toneAt(0.5, 0, 0)).toBe('#c1b4be');
    expect(toneAt(1, 0, 0)).toBe('#929fc8');
    expect(toneAt(0, 1, 0)).toBe('#f0f4ff');
    expect(toneAt(1, 1, 0)).toBe('#f0f4ff');
    // Under a street lamp it is warmer and brighter for a moment.
    expect(toneAt(1, 0, 1)).toBe('#c3b8b8');
  });

  it('passes a street lamp every 13 metres, at night and on the way', () => {
    expect(lampPulse(6.5, 19, 1, 0)).toBe(1);
    expect(lampPulse(19.5, 19, 1, 0)).toBe(1);
    expect(lampPulse(0, 19, 1, 0)).toBe(0);
    expect(lampPulse(6.5, 0, 1, 0)).toBe(0);
    expect(lampPulse(6.5, 19, 0, 0)).toBe(0);
    // The station's own light takes over.
    expect(lampPulse(6.5, 19, 1, 0.5)).toBe(0);
  });

  it('bobs the car by at most a point, and only on the move', () => {
    expect(Math.abs(bobAt(12, 0))).toBe(0);
    for (let s = 0; s < TRIP; s += 0.3) expect(Math.abs(bobAt(s, 19))).toBeLessThanOrEqual(1);
  });
});

describe('the station coming in from the front', () => {
  it('stands where it was drawn when the car has arrived', () => {
    for (const layer of ['pumps', 'canopy', 'shop'] as const) {
      expect(stationLayer(views.photo, layer, 0)).toEqual({ scale: 1, x: 0 });
      expect(stationLayer(views.side, layer, 0)).toEqual({ scale: 1, x: 0 });
    }
  });

  it('is larger and further left while it is nearer to the camera', () => {
    const pumps = stationLayer(views.photo, 'pumps', -10)!;
    expect(pumps.scale).toBeCloseTo(2.2332, 3);
    expect(pumps.x).toBeCloseTo(-3942, 0);
  });

  it('only slides in as seen from the side', () => {
    // The pumps stand 18.3 m from the camera, where the lens shows 3708 pixels across that.
    const pumps = stationLayer(views.side, 'pumps', -18.3)!;
    expect(pumps.scale).toBeCloseTo(1);
    expect(pumps.x).toBeCloseTo(-3708);
  });

  it('is left out while it would be behind the camera', () => {
    expect(stationLayer(views.photo, 'pumps', -20)).toBeNull();
    expect(stationLayer(views.photo, 'shop', -20)).not.toBeNull();
    expect(stationLayer(views.photo, 'shop', -30)).toBeNull();
  });
});

/** The points of a path, for checks on where it reaches. */
const points = (d: string) =>
  [...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map(([, x, y]) => ({
    x: +x,
    y: +y,
  }));

describe('what moves on the road', () => {
  it('draws the lane dashes in the camera’s perspective', () => {
    // As seen from the side: the dash from u -2 to 1.9, between 2.59 and 2.71 m across.
    expect(roadPaths(views.side, 0, 0).dashes).toContain(
      'M179 1239.4L1005.8 1239.4L1003.1 1237.5L181.9 1237.5Z',
    );
  });

  it('moves the dashes back as the car drives, and repeats every 9 metres', () => {
    const start = roadPaths(views.side, 0, 0);
    expect(roadPaths(views.side, 9, 0).dashes).toBe(start.dashes);
    expect(roadPaths(views.side, 1, 0).dashes).toContain('M391 1239.4');
  });

  it('keeps to the picture and in front of the camera', () => {
    for (const view of [views.photo, views.side]) {
      for (let s = 0; s < TRIP; s += 3.7) {
        const { dashes, posts, streaks } = roadPaths(view, s, 19);
        expect(dashes + posts + streaks).not.toMatch(/NaN|Infinity|\.\d\d/);
        for (const d of dashes.split('Z').filter(Boolean)) {
          expect(points(d).some(({ x }) => x >= 0)).toBe(true);
          expect(points(d).some(({ x }) => x <= PICTURE.width)).toBe(true);
        }
      }
    }
  });

  it('has streaks only at speed, the same ones every time', () => {
    expect(roadPaths(views.photo, 20, 0).streaks).toBe('');
    const fast = roadPaths(views.photo, 20, 19).streaks;
    expect(fast).toMatch(/^M/);
    expect(roadPaths(views.photo, 20, 19).streaks).toBe(fast);
  });

  it('draws the posts, and the lights of other cars as a soft and a bright line', () => {
    const { posts, lights } = roadPaths(views.photo, 0, 10);
    expect(posts).toMatch(/^M/);
    expect(lights).toHaveLength(6);
    expect(lights[0]).toMatchObject({ color: '#ff3c28', opacity: 0.08 });
    expect(lights[1]).toMatchObject({ color: '#ff3c28', opacity: 0.8 });
  });
});

describe('the display of the pump beside the car', () => {
  // Measured in the pictures that station.py drew.
  it('lies where the station’s picture has it', () => {
    const photo = pumpDisplay(views.photo);
    expect(photo.x).toBeCloseTo(58, -1);
    expect(photo.y).toBeCloseTo(840, -1);
    expect(photo.width).toBeCloseTo(116, -1);
    const side = pumpDisplay(views.side);
    expect(side.x).toBeCloseTo(68, -1);
    expect(side.y).toBeCloseTo(923, -1);
  });
});

/** rotate(turn) · scale · rotate(back), as [along x, down x, along y, down y]. */
function matrix({ turn, scaleX, scaleY, back }: ReturnType<typeof wheelTransform>) {
  const [c, s, C, S] = [Math.cos(turn), Math.sin(turn), Math.cos(back), Math.sin(back)];
  return [
    c * scaleX * C - s * scaleY * S,
    -c * scaleX * S - s * scaleY * C,
    s * scaleX * C + c * scaleY * S,
    -s * scaleX * S + c * scaleY * C,
  ];
}

describe('the turning wheels', () => {
  const close = (actual: number[], expected: number[]) =>
    actual.forEach((value, i) => expect(value).toBeCloseTo(expected[i], 4));

  it('lays the near wheel in the car’s long side', () => {
    // Narrowed by the turn of 54°, and falling a little towards the back.
    close(matrix(wheelTransform('near', 1, false)), [0.5878, 0, -0.0516, 1]);
    close(matrix(wheelTransform('near', 1.1, false)), [0.6466, 0, -0.0568, 1]);
  });

  it('is narrower on the rear wheel, which is further away', () => {
    close(matrix(wheelTransform('rear', 1, false)), [0.4976, 0, -0.0437, 1]);
  });

  it('leans the other way in a mirrored photo', () => {
    close(matrix(wheelTransform('near', 1, true)), [0.5878, 0, 0.0516, 1]);
  });

  it('turns by the way driven over the wheel’s radius', () => {
    expect(rolled(0)).toBe(0);
    expect(rolled(0.32)).toBeCloseTo(1);
    expect(rolled(3.2)).toBeCloseTo(10);
  });
});
