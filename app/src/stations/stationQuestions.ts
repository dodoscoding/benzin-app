import type { FillUp } from 'fuel-engine';
import { db } from '../db/database';
import { fillUps } from '../db/history';
import type { FillUpProblem } from '../db/rules';
import type { TripStore } from '../tracking/recorder';
import { tripStore } from '../tracking/store';
import {
  distanceKm,
  hasDriving,
  isAccurate,
  type Position,
  type TripPoint,
} from '../tracking/trip';

// Starting values, to be tuned with real drives.
const SLOW_MPS = 20 / 3.6; // a stop begins below this speed
const AT_STATION_M = 75;
const LEFT_STATION_M = 150;
const DUE_AFTER_MS = 3 * 60_000;
// Points can arrive late, several at once. The wait lets one of them still cancel the notification.
const NOTIFY_AHEAD_MS = 5000;
const NOTIFY_LATE_MS = 3 * 60_000; // after this, the driver is no longer at the pump

/** An open question about one stop at a petrol station. */
export type StationQuestion = {
  id: number; // never used again for another question
  stoppedAt: number;
  dueAt: number;
};

/** The place is that of the station. */
type Stop = Position & { stoppedAt: number };
/** Why an answer was refused. */
export type AnswerProblem = FillUpProblem | 'noCar' | 'questionClosed';
type NearestStation = (point: Position) => (Position & { distanceM: number }) | null;

/** Asks a question in a notification. Neither call may throw or wait: the card doesn't need them. */
export type StationNotifier = {
  /** Shows the notification at this time. */
  schedule(question: StationQuestion, at: number): void;
  /** Takes back a waiting notification and removes one that was shown. */
  cancel(id: number): void;
};

const hasLeft = (point: Position, station: Position) =>
  distanceKm(point, station) * 1000 > LEFT_STATION_M;
const isSlow = ({ speed }: TripPoint) => speed >= 0 && speed < SLOW_MPS; // negative is unknown

export function createStationQuestions(nearestStation: NearestStation, notifier: StationNotifier) {
  const listeners = new Set<() => void>();
  let due: readonly StationQuestion[] = [];
  let cached: { questions: (StationQuestion & Position)[]; latest: Stop | null } | undefined;

  /** All open questions, also those not due yet, and the stop that the car has not left yet. */
  function stored() {
    cached ??= {
      questions: db.getAllSync('SELECT * FROM station_question ORDER BY stoppedAt'),
      latest: db.getFirstSync('SELECT stoppedAt, latitude, longitude FROM latest_stop'),
    };
    return cached;
  }

  function write(task: () => void) {
    db.withTransactionSync(task);
    cached = undefined;
    listeners.forEach((listener) => listener());
  }

  /** Every way of closing a question goes through here. */
  function remove(id: number) {
    db.runSync('DELETE FROM station_question WHERE id = ?', [id]);
    notifier.cancel(id);
  }
  const find = (id: number): StationQuestion | undefined =>
    stored().questions.find((question) => question.id === id);
  const isOpen = (id: number) => find(id) !== undefined;

  function atStation(point: Position) {
    const station = nearestStation(point);
    return station && station.distanceM <= AT_STATION_M ? station : null;
  }

  /**
   * The stop to ask about now that this point was recorded: the one the car is still at, or one it
   * has left since if this point shows it for the first time. Reads all points in order of time,
   * because they can arrive in another one.
   */
  function stopShownBy(point: TripPoint): (Stop & { leftAt?: number }) | null {
    const points = tripStore.openPoints().filter(isAccurate);
    let stop: Stop | null = null;
    let slowPoints: TripPoint[] = [];
    for (const [i, p] of points.entries()) {
      if (stop && hasLeft(p, stop)) {
        if (slowPoints.length === 1 && slowPoints[0].id === point.id) {
          return { ...stop, leftAt: p.time };
        }
        stop = null;
        slowPoints = [];
      }
      const station = isSlow(p) && atStation(p);
      if (!station) continue;
      if (!stop && hasDriving(points.slice(0, i + 1))) {
        stop = { stoppedAt: p.time, latitude: station.latitude, longitude: station.longitude };
      }
      if (stop) slowPoints.push(p);
    }
    return stop;
  }

  function noticeLeaving(point: TripPoint) {
    const { questions, latest } = stored();
    const early = questions.filter(
      (q) => point.time > q.stoppedAt && point.time < q.dueAt && hasLeft(point, q),
    );
    const left = latest !== null && point.time > latest.stoppedAt && hasLeft(point, latest);
    if (early.length === 0 && !left) return;
    write(() => {
      early.forEach(({ id }) => remove(id));
      if (left) db.runSync('DELETE FROM latest_stop');
    });
  }

  function noticeStop(point: TripPoint) {
    // The points of a trip can be thousands, so they are read only when all else fits.
    if (stored().latest || !isSlow(point) || !atStation(point)) return;
    if (!db.getFirstSync('SELECT id FROM car')) return;
    const stop = stopShownBy(point);
    if (!stop) return;
    const { stoppedAt, latitude, longitude, leftAt } = stop;
    const dueAt = stoppedAt + DUE_AFTER_MS;
    if (leftAt !== undefined && leftAt < dueAt) return;
    let id = 0;
    write(() => {
      id = db.runSync(
        `INSERT INTO station_question (stoppedAt, dueAt, latitude, longitude)
         VALUES (?, ?, ?, ?)`,
        [stoppedAt, dueAt, latitude, longitude],
      ).lastInsertRowId;
      if (leftAt !== undefined) return;
      db.runSync(
        'INSERT INTO latest_stop (id, stoppedAt, latitude, longitude) VALUES (1, ?, ?, ?)',
        [stoppedAt, latitude, longitude],
      );
    });
    const now = Date.now();
    if (leftAt !== undefined || now - dueAt > NOTIFY_LATE_MS) return; // only the card
    notifier.schedule({ id, stoppedAt, dueAt }, Math.max(dueAt, now + NOTIFY_AHEAD_MS));
  }

  return {
    /** Takes a point of the trip in progress, after it was recorded. Its own time decides. */
    point(point: TripPoint): void {
      if (!isAccurate(point)) return;
      noticeLeaving(point);
      noticeStop(point);
    },
    /** The questions that are due, oldest first. The same object until these change. */
    read(): readonly StationQuestion[] {
      const next = stored().questions.filter(({ dueAt }) => dueAt <= Date.now());
      const same = next.length === due.length && next.every(({ id }, i) => id === due[i].id);
      if (!same) due = next;
      return due;
    },
    /** An open question, also just before it is due: iOS can show its notification a second early. */
    find,
    /**
     * Calls the listener after every change, and when a question becomes due. Timers stand still
     * while the phone sleeps, so read again when the app is opened. Returns a function that stops this.
     */
    subscribe(listener: () => void): () => void {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const update = () => {
        waitForNext();
        listener();
      };
      const waitForNext = () => {
        clearTimeout(timer);
        const now = Date.now();
        const next = stored().questions.find(({ dueAt }) => dueAt > now);
        if (next) timer = setTimeout(update, next.dueAt - now);
      };
      listeners.add(update);
      waitForNext();
      return () => {
        listeners.delete(update);
        clearTimeout(timer);
      };
    },
    /**
     * Saves the fill-up and closes this question. Returns why it was refused, or null when saved.
     * A question that is closed already saves nothing, so an answer can't count twice.
     */
    addFillUp(id: number, fillUp: FillUp): AnswerProblem | null {
      if (!isOpen(id)) return 'questionClosed';
      const problem = fillUps.add(fillUp);
      if (!problem) write(() => remove(id));
      return problem;
    },
    /** Closes the question without a fill-up ("Almadım"). */
    decline(id: number): void {
      if (isOpen(id)) write(() => remove(id));
    },
  };
}

export type StationQuestions = ReturnType<typeof createStationQuestions>;

/** Passes on every recorded point. A failure is only logged, so that it never stops the recording. */
export function withStationQuestions(store: TripStore, questions: StationQuestions): TripStore {
  return {
    ...store,
    addPoint(point) {
      store.addPoint(point);
      try {
        questions.point(point);
      } catch (error) {
        console.error('Station question failed', error);
      }
    },
  };
}
