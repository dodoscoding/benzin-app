import { distanceKm, isAccurate, type Position, type TripPoint } from '../tracking/trip';

/** A police checkpoint (çevirme), or police measuring speed. */
export type ReportKind = 'check' | 'speed';

/** What a driver marked, as everybody sees it. Nobody sees who it was. */
export type Report = Position & {
  id: string;
  kind: ReportKind;
  /** When it was marked, or last confirmed. */
  at: number;
  /** How many others said that it is still there, or that it is gone. */
  yes: number;
  no: number;
};

const HOUR = 3_600_000;
const STAYS_MS: Record<ReportKind, number> = { check: 2 * HOUR, speed: HOUR };
/** The database lets anyone delete a report that is older. */
export const DELETE_AFTER_MS = 2 * HOUR;
const GONE = 2;
/** Clocks differ a little. */
const CLOCK_MS = 10 * 60_000;

/** The database takes nothing from elsewhere: in some countries such marks are against the law. */
export const inCyprus = ({ latitude, longitude }: Position) =>
  latitude >= 34.5 && latitude <= 35.75 && longitude >= 32.2 && longitude <= 34.65;

export const isStanding = ({ kind, at, no }: Report, now: number) =>
  no < GONE && now - at < STAYS_MS[kind];

/** Reads what the database sent, and drops what isn't a report. Another version may have sent it. */
export function reportsFrom(answer: unknown, now: number): Report[] {
  if (!answer || typeof answer !== 'object') return [];
  return Object.entries(answer).flatMap(([id, value]) => {
    const { kind, lat, lon, at, yes, no } = value ?? {};
    const right =
      (kind === 'check' || kind === 'speed') &&
      [lat, lon, at, yes, no].every(Number.isFinite) &&
      at <= now + CLOCK_MS;
    return right ? [{ id, kind, latitude: lat, longitude: lon, at, yes, no }] : [];
  });
}

/** The one that is marked already, which another tap only confirms. */
const SAME_KM = 0.3;
export const sameReport = (reports: readonly Report[], kind: ReportKind, at: Position) =>
  reports.find((one) => one.kind === kind && distanceKm(one, at) < SAME_KM);

/** How many drivers have seen it. */
export const seenBy = ({ yes }: Report) => yes + 1;

const radians = (degrees: number) => (degrees * Math.PI) / 180;
/** The direction from one point to another, in degrees from north. */
export function bearing(a: Position, b: Position) {
  const east = (b.longitude - a.longitude) * Math.cos(radians((a.latitude + b.latitude) / 2));
  const north = b.latitude - a.latitude;
  return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
}
const apart = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);

/** Shorter steps say little about the direction. */
const STEP_KM = 0.015;
const DRIVING_MPS = 4;
const FAST_MPS = 20;
const HERE_KM = 0.15;
const PASSED_KM = 0.3;

type Seen = { warned: Set<string>; near: Set<string>; asked: Set<string> };

/**
 * Follows a car past the reports on its way: which one comes, and which one it has just passed. Each is
 * told once.
 */
export class Passing {
  private last?: TripPoint;
  private heading?: number;
  private readonly seen: Seen = { warned: new Set(), near: new Set(), asked: new Set() };

  /** The driver marked or answered this one, so it is no news. */
  know(id: string) {
    this.seen.warned.add(id);
    this.seen.asked.add(id);
  }

  move(point: TripPoint, reports: readonly Report[]): { ahead?: Report; passed?: Report } {
    if (!isAccurate(point) || (this.last && point.time <= this.last.time)) return {};
    if (!this.last) {
      this.last = point;
      return {};
    }
    if (distanceKm(this.last, point) >= STEP_KM) {
      this.heading = bearing(this.last, point);
      this.last = point;
    }
    const { warned, near, asked } = this.seen;
    const km = new Map(reports.map((one) => [one, distanceKm(point, one)]));
    const sorted = [...reports].sort((a, b) => km.get(a)! - km.get(b)!);
    for (const one of reports) if (km.get(one)! < HERE_KM) near.add(one.id);
    const passed = sorted.find(
      (one) => near.has(one.id) && !asked.has(one.id) && km.get(one)! > PASSED_KM,
    );
    if (passed) asked.add(passed.id);
    const ahead =
      point.speed >= DRIVING_MPS && this.heading !== undefined
        ? sorted.find(
            (one) =>
              !warned.has(one.id) &&
              !near.has(one.id) &&
              km.get(one)! < (point.speed >= FAST_MPS ? 1.5 : 1) &&
              apart(bearing(point, one), this.heading!) < 40,
          )
        : undefined;
    if (ahead) warned.add(ahead.id);
    return { ahead, passed };
  }
}
