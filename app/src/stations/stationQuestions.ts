import type { FillUp } from 'fuel-engine';
import { subscribe as onStorageChange } from '../db/changes';
import { cars, fleet, unwantedDrive } from '../db/fleet';
import { db } from '../db/database';
import { addAnswer, hasTypedFillUp } from '../db/history';
import type { FillUpProblem } from '../db/rules';
import type { TripStore } from '../tracking/recorder';
import { openSince, tripStore } from '../tracking/store';
import {
  hasDriving,
  isAccurate,
  isDriving,
  type Position,
  type TripPoint,
} from '../tracking/trip';
import {
  DUE_AFTER_MS,
  EXPIRES_AFTER_MS,
  NOTIFY_AHEAD_MS,
  NOTIFY_LATE_MS,
  TYPED_WITHIN_MS,
} from './limits';
import {
  hasLeft,
  slowAtStation,
  stoodAtPump,
  stopAtStart,
  stopShownBy,
  type StationLookup,
  type Stop,
} from './stationStop';

/** An open question about one stop at a petrol station. */
export type StationQuestion = {
  id: number; // never used again for another question
  carId: number; // the car that was driven, or 0 until the driver says which one it was
  stoppedAt: number;
  dueAt: number;
};

/** Why an answer was refused. */
export type AnswerProblem = FillUpProblem | 'noCar' | 'questionClosed';

/** Asks a question in a notification. Neither call may throw or wait: the card doesn't need them. */
export type StationNotifier = {
  /** Shows the notification at this time. */
  schedule(question: StationQuestion, at: number): void;
  /** Takes back a waiting notification and removes one that was shown. */
  cancel(id: number): void;
};

const isExpired = ({ stoppedAt }: { stoppedAt: number }) =>
  Date.now() - stoppedAt >= EXPIRES_AFTER_MS;

export function createStationQuestions(lookup: StationLookup, notifier: StationNotifier) {
  const listeners = new Set<() => void>();
  let due: readonly StationQuestion[] = [];
  let cached: { questions: (StationQuestion & Position)[]; latest: Stop | null } | undefined;
  // The latest notification and when it is shown. Forgotten at a restart: at worst, one comes late.
  let scheduled: { id: number; at: number } | undefined;
  /** The trip, by its first point, whose beginning was already looked at for a stop. */
  let begun: number | null = null;

  /**
   * Deletes expired questions, then returns all open ones of every car, also those not due yet, and
   * the stop that the car has not left yet. Everything asks here first. Deleting tells no listener,
   * because a screen may be reading while it draws; the timer in `subscribe` does.
   */
  function expireAndRead() {
    cached ??= {
      questions: db.getAllSync(
        `SELECT id,carId,stoppedAt,dueAt,latitude,longitude FROM station_question
         WHERE carId=0 OR carId IN (SELECT id FROM car WHERE archived=0) ORDER BY stoppedAt`,
      ),
      latest: db.getFirstSync('SELECT stoppedAt, latitude, longitude FROM latest_stop'),
    };
    const expired = cached.questions.filter(isExpired);
    if (expired.length === 0) return cached;
    const rest = { ...cached, questions: cached.questions.filter((q) => !expired.includes(q)) };
    try {
      expired.forEach(({ id }) => remove(id));
    } catch (error) {
      console.error('Expired station question not deleted', error); // the next launch tries again
    }
    cached = rest;
    return cached;
  }

  function announce() {
    cached = undefined;
    listeners.forEach((listener) => listener());
  }

  function write(task: () => void) {
    db.withTransactionSync(task);
    announce();
  }

  /** Every way of closing a question goes through here. */
  function remove(id: number) {
    db.runSync('DELETE FROM station_question WHERE id = ?', [id]);
    cached = undefined;
    // This can be part of a transaction. By the next step it is over, and if it failed, the question
    // is still there and keeps its notification.
    Promise.resolve()
      .then(() => {
        if (!isOpen(id)) notifier.cancel(id);
      })
      .catch((error) => console.error('Station notification not cancelled', error));
  }
  const find = (id: number): StationQuestion | undefined =>
    expireAndRead().questions.find((question) => question.id === id);
  const isOpen = (id: number) => find(id) !== undefined;
  /** Whether an answer now would go to the right car: answers are saved for the car on screen. */
  const isOnScreen = ({ carId }: StationQuestion) => carId === 0 || carId === fleet().active;

  /** Whether the stop was in a trip marked "Başka araç". It can lie after the trip's `endedAt`. */
  const isOtherCar = (stoppedAt: number) =>
    db.getFirstSync(
      `SELECT trip.id FROM trip_point JOIN trip ON trip.id = tripId
       WHERE trip_point.time = ? AND notMyCar = 1`,
      [stoppedAt],
    ) !== null;

  /** Whether a question about this stop needs no answer. */
  const isSettled = (stoppedAt: number, carId: number) =>
    isExpired({ stoppedAt }) ||
    hasTypedFillUp(carId, stoppedAt - TYPED_WITHIN_MS, stoppedAt + TYPED_WITHIN_MS) ||
    isOtherCar(stoppedAt);

  function closeSettled() {
    const settled = expireAndRead().questions.filter((q) => isSettled(q.stoppedAt, q.carId));
    if (settled.length > 0) write(() => settled.forEach(({ id }) => remove(id)));
  }

  /** Whether the car stood at the pump from this stop on, for less than the usual 3 minutes. */
  const wasQuick = ({ stoppedAt, latitude, longitude }: Stop) =>
    stoodAtPump(
      tripStore.openPoints().filter(({ time }) => time >= stoppedAt),
      { latitude, longitude },
    );

  /** The car being driven, which need not be the one on screen. 0 when it isn't known yet. */
  function drivenCar(): number | null {
    if (unwantedDrive()) return null;
    const { riding, active } = fleet();
    const carId = riding ?? active;
    return cars().some(({ id }) => carId === 0 || id === carId) ? carId : null;
  }

  const insert = (carId: number, { stoppedAt, latitude, longitude }: Stop) =>
    db.runSync(
      `INSERT INTO station_question (carId, stoppedAt, dueAt, latitude, longitude)
       VALUES (?, ?, ?, ?, ?)`,
      [carId, stoppedAt, stoppedAt + DUE_AFTER_MS, latitude, longitude],
    ).lastInsertRowId;

  /** Once a trip shows driving, whether it began at a station that the app was woken too late for. */
  function noticeStopAtStart(point: TripPoint) {
    if (!isDriving(point)) return;
    const since = openSince();
    if (since === null || since === begun) return;
    const points = tripStore.openPoints();
    if (!hasDriving(points)) return;
    begun = since;
    const stop = stopAtStart(points, tripStore.parked(), lookup);
    const carId = drivenCar();
    if (!stop || carId === null || isSettled(stop.stoppedAt, carId)) return;
    const asked = expireAndRead().questions.some((q) => q.stoppedAt >= since);
    if (!asked) write(() => insert(carId, stop));
  }

  function noticeLeaving(point: TripPoint) {
    const { questions, latest } = expireAndRead();
    const early = questions.filter(
      (q) =>
        point.time > q.stoppedAt && point.time < q.dueAt && hasLeft(point, q) && !wasQuick(q),
    );
    // A stop in the future is from before the phone's clock was corrected. Any point can end it.
    const left =
      latest !== null &&
      (point.time > latest.stoppedAt || latest.stoppedAt > Date.now()) &&
      hasLeft(point, latest);
    if (early.length === 0 && !left) return;
    write(() => {
      early.forEach(({ id }) => remove(id));
      if (left) db.runSync('DELETE FROM latest_stop');
    });
    // Points that arrive late can show this after 3 minutes, but before the notification is shown.
    if (left && scheduled && Date.now() < scheduled.at && isOpen(scheduled.id)) {
      notifier.cancel(scheduled.id);
    }
  }

  function noticeStop(point: TripPoint) {
    // The points of a trip can be thousands, so they are read only when all else fits.
    if (expireAndRead().latest || !slowAtStation(point, lookup)) return;
    const carId = drivenCar();
    if (carId === null) return;
    const stop = stopShownBy(point, tripStore.openPoints(), lookup);
    if (!stop) return;
    const { stoppedAt, latitude, longitude, leftAt } = stop;
    const dueAt = stoppedAt + DUE_AFTER_MS;
    if (leftAt !== undefined && leftAt < dueAt && !wasQuick(stop)) return;
    let id: number | undefined;
    write(() => {
      if (!isSettled(stoppedAt, carId)) {
        id = insert(carId, stop);
      }
      if (leftAt !== undefined) return;
      db.runSync(
        'INSERT INTO latest_stop (id, stoppedAt, latitude, longitude) VALUES (1, ?, ?, ?)',
        [stoppedAt, latitude, longitude],
      );
    });
    if (id === undefined) return;
    const now = Date.now();
    if (leftAt !== undefined || now - dueAt > NOTIFY_LATE_MS) return; // only the card
    scheduled = { id, at: Math.max(dueAt, now + NOTIFY_AHEAD_MS) };
    notifier.schedule({ id, carId, stoppedAt, dueAt }, scheduled.at);
  }

  try {
    expireAndRead(); // deletes expired questions at launch
  } catch (error) {
    console.error('Station questions not read at launch', error); // tracking has to start anyway
  }
  let visibleCar = fleet().active;
  onStorageChange(() => {
    const id = fleet().active;
    if (id !== visibleCar) {
      visibleCar = id;
      announce();
    } else cached = undefined;
    closeSettled();
  });

  return {
    /** Takes a point of the trip in progress, after it was recorded. Its own time decides. */
    point(point: TripPoint): void {
      if (!isAccurate(point)) return;
      noticeLeaving(point);
      noticeStop(point);
      noticeStopAtStart(point);
    },
    /**
     * The questions that are due, oldest first: those of the car on screen, and those of a drive
     * without a car yet. The same object until these change.
     */
    read(): readonly StationQuestion[] {
      const next = expireAndRead().questions.filter(
        (question) => question.dueAt <= Date.now() && isOnScreen(question),
      );
      const same = next.length === due.length && next.every(({ id }, i) => id === due[i].id);
      if (!same) due = next;
      return due;
    },
    /**
     * An open question of any car, also just before it is due: iOS can show its notification a
     * second early.
     */
    find,
    /** Forgets what is held in memory, after the tables were emptied. */
    forget(): void {
      scheduled = undefined;
      announce();
    },
    /**
     * Calls the listener after every change, and when a question becomes due or expires. Timers stand
     * still while the phone sleeps, so read again when the app is opened. Returns a function that
     * stops this.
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
        const next = expireAndRead()
          .questions.flatMap(({ stoppedAt, dueAt }) => [dueAt, stoppedAt + EXPIRES_AFTER_MS])
          .filter((time) => time > now);
        if (next.length > 0) timer = setTimeout(update, Math.min(...next) - now);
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
     * A question that is closed already saves nothing, so an answer can't count twice. Nor does one
     * of another car than the one on screen, which would get the fuel.
     */
    addFillUp(id: number, fillUp: FillUp): AnswerProblem | null {
      const question = find(id);
      if (!question || !isOnScreen(question)) return 'questionClosed';
      const problem = addAnswer(fillUp, () => remove(id));
      if (!problem) announce();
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
