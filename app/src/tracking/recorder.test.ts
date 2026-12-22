import { beforeEach, describe, expect, it } from 'vitest';
import { TripRecorder, type TripStore } from './recorder';
import type { Trip, TripPoint } from './trip';

class MemoryStore implements TripStore {
  open: TripPoint[] = [];
  addPoint(point: TripPoint) {
    this.open.push(point);
  }
  openPoints() {
    return [...this.open];
  }
  closeOpenPoints() {
    this.open = [];
  }
}

const point = (i: number): TripPoint => ({
  id: String(i),
  time: i * 10_000,
  latitude: 35 + (i * 0.2) / 111.195, // 200 m every 10 s
  longitude: 33,
  accuracy: 10,
  speed: 20,
});

let store: MemoryStore;
let trips: Trip[];
let recorder: TripRecorder;

beforeEach(() => {
  store = new MemoryStore();
  trips = [];
  recorder = new TripRecorder(store, (trip) => trips.push(trip));
});

describe('TripRecorder', () => {
  it('reports one trip when the car stops', () => {
    recorder.resume(false, 0);
    recorder.motion(true, point(0));
    for (let i = 1; i <= 20; i++) recorder.point(point(i));
    recorder.motion(false, point(20));
    expect(trips).toHaveLength(1);
    expect(trips[0].distanceKm).toBeCloseTo(4, 1);
    expect(store.open).toEqual([]);
  });

  it('ignores points while parked', () => {
    recorder.resume(false, 0);
    recorder.point(point(1));
    expect(store.open).toEqual([]);
  });

  it('continues a trip after a relaunch while driving', () => {
    for (let i = 0; i <= 10; i++) store.addPoint(point(i));
    recorder.resume(true, 110_000);
    recorder.point(point(11));
    expect(trips).toEqual([]);
    expect(store.open).toHaveLength(12);
  });

  it('closes an unfinished trip when relaunched after parking', () => {
    for (let i = 0; i <= 10; i++) store.addPoint(point(i));
    recorder.resume(false, 110_000);
    expect(trips).toHaveLength(1);
  });

  it('does not join an old trip to a new one', () => {
    for (let i = 0; i <= 10; i++) store.addPoint(point(i));
    recorder.resume(true, 3_600_000);
    expect(trips).toHaveLength(1);
    expect(store.open).toEqual([]);
  });
});
