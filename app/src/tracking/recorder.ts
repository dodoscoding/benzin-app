import { summariseTrip, type Trip, type TripPoint } from './trip';

export interface TripStore {
  addPoint(point: TripPoint): void;
  /** Points not yet assigned to a finished trip. */
  openPoints(): TripPoint[];
  /** Files the open points under the trip, or drops them when it is null. */
  closeOpenPoints(trip: Trip | null): void;
}

const STALE_AFTER_MS = 10 * 60_000;

export class TripRecorder {
  private moving = false;
  private stoppedAt = 0;

  constructor(
    private readonly store: TripStore,
    private readonly onTrip: (trip: Trip) => void,
  ) {}

  /** Call once at launch, before any events. */
  resume(isMoving: boolean, now: number): void {
    this.moving = isMoving; // first, so that it holds also when closing fails
    const newest = Math.max(0, ...this.store.openPoints().map((p) => p.time));
    if (!isMoving || now - newest > STALE_AFTER_MS) this.close();
  }

  /** Forgets the trip in progress, after its points were deleted or are about to be. */
  reset(): void {
    this.moving = false;
  }

  /**
   * `isMoving` is the library's motion state when it recorded the point. It starts a trip too,
   * because the report of the start can be lost when it comes before anyone listens. A point from
   * before the last stop starts nothing, or it would join the next drive.
   */
  point(point: TripPoint, isMoving = false): void {
    if (isMoving && point.time > this.stoppedAt) this.moving = true;
    if (this.moving) this.store.addPoint(point);
  }

  motion(isMoving: boolean, point: TripPoint): void {
    if (isMoving) {
      this.moving = true;
      this.store.addPoint(point);
    } else {
      this.moving = false;
      this.stoppedAt = point.time;
      this.close();
    }
  }

  /** Files the open points as a finished trip, or drops them when they make none. */
  close(): void {
    const points = this.store.openPoints();
    if (points.length === 0) return;
    const trip = summariseTrip(points);
    this.store.closeOpenPoints(trip);
    if (trip) this.onTrip(trip);
  }
}
