/** The reports as this phone knows them: read while someone looks or drives, and told in time. */
import storage from 'expo-sqlite/kv-store';
import { distanceText } from '../driverMap/around';
import { t } from '../i18n';
import { reportNotSent, reportTooSoon } from '../popup/results';
import { AccountLost, Denied } from '../sharedCar/cloud';
import { sharingConfig } from '../sharedCar/config';
import { accountLost } from '../sharedCar/sync';
import { warnAhead } from '../stations/notifications';
import { distanceKm, isDriving, type Position, type TripPoint } from '../tracking/trip';
import { eraseReporter, fetchReports, sendReport, sendVote } from './cloud';
import { REPORTS_OPEN } from './open';
import {
  inCyprus,
  isStanding,
  Passing,
  sameReport,
  seenBy,
  type Report,
  type ReportKind,
} from './reports';

const ANSWER = 'reports.answer';
/** The database knows which report this phone sent last. */
const REPORTED = 'reports.reported';
const EVERY_MS = 2 * 60_000;
/** The database takes one a minute from each phone. */
const AGAIN_MS = 60_000;
/** Long enough to choose another kind or take it back. */
export const DRAFT_MS = 5_000;
const QUESTION_MS = 20_000;

export type Draft = { kind: ReportKind; at: Position };
export type Watched = {
  reports: readonly Report[];
  /** Marked with one tap, and sent in a moment. */
  draft?: Draft;
  /** The one that was just passed: is it still there? */
  question?: Report;
  /** The one that comes. */
  ahead?: Report;
};

let state: Watched = { reports: [] };
const listeners = new Set<() => void>();
function change(next: Partial<Watched>) {
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}
export const watched = () => state;
export function onWatched(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

let passing = new Passing();
let lastRead = -Infinity;
let lastSent = -Infinity;
let sending: ReturnType<typeof setTimeout> | undefined;
let asking: ReturnType<typeof setTimeout> | undefined;

/** Whether the driver wants the reports. Undefined until they answered. */
export function reportsAnswer(): 'yes' | 'no' | undefined {
  try {
    const answer = storage.getItemSync(ANSWER);
    return answer === 'yes' || answer === 'no' ? answer : undefined;
  } catch {
    return undefined;
  }
}
export function answerReports(wanted: boolean) {
  try {
    storage.setItemSync(ANSWER, wanted ? 'yes' : 'no');
  } catch {
    console.warn('Answer about the reports not saved');
  }
  lastRead = -Infinity;
  change({ reports: [], question: undefined, ahead: undefined });
}
/** A build without the Firebase project has no reports. */
export const canReport = () => REPORTS_OPEN && sharingConfig() !== null;
const cloudIfWanted = () => (REPORTS_OPEN && reportsAnswer() === 'yes' ? sharingConfig() : null);

function failed(error: unknown) {
  console.warn('Reports not reached', error);
  if (error instanceof AccountLost) accountLost();
}

/** Reads them again, but not more often than every other minute. Says nothing without a connection. */
export async function refreshReports(now = Date.now()): Promise<void> {
  const cloud = cloudIfWanted();
  if (!cloud) return;
  const standing = state.reports.filter((one) => isStanding(one, now));
  if (standing.length !== state.reports.length) change({ reports: standing });
  if (now - lastRead < EVERY_MS) return;
  lastRead = now;
  try {
    const found = await fetchReports(cloud, now);
    if (cloudIfWanted()) change({ reports: found.filter((one) => isStanding(one, now)) });
  } catch (error) {
    failed(error);
  }
}

export const reportName = (kind: ReportKind) =>
  kind === 'check' ? t('Çevirme') : t('Hız kontrolü');

function ask(report: Report) {
  clearTimeout(asking);
  asking = setTimeout(() => change({ question: undefined }), QUESTION_MS);
  change({ question: report });
}

/** Every position of a drive, from the recording and from an open map. */
export function driven(point: TripPoint) {
  if (!cloudIfWanted() || !inCyprus(point)) return;
  if (isDriving(point)) void refreshReports(point.time);
  const { ahead, passed } = passing.move(point, state.reports);
  // What was announced is over once it was passed, or the car turned off.
  const shown = state.ahead;
  if (shown && (passed?.id === shown.id || distanceKm(point, shown) > 2))
    change({ ahead: undefined });
  if (ahead) {
    change({ ahead });
    const distance = distanceText(distanceKm(point, ahead));
    warnAhead(
      ahead.kind === 'check'
        ? t('{distance} ileride çevirme', { distance })
        : t('{distance} ileride hız kontrolü', { distance }),
      t('{n} sürücü gördü', { n: seenBy(ahead) }),
    );
  }
  if (passed) ask(passed);
}

/** One tap marks a checkpoint here. It is sent by itself unless the driver takes it back. */
export function propose(at: Position) {
  if (Date.now() - lastSent < AGAIN_MS) return reportTooSoon();
  clearTimeout(sending);
  sending = setTimeout(() => void settle(), DRAFT_MS);
  change({ draft: { kind: 'check', at } });
}
export function takeBack() {
  clearTimeout(sending);
  change({ draft: undefined });
}

/** Sends what was marked, as another kind if the driver chose one. */
export async function settle(kind = state.draft?.kind) {
  const { draft } = state;
  takeBack();
  const cloud = cloudIfWanted();
  if (!draft || !kind || !cloud) return;
  const known = sameReport(state.reports, kind, draft.at);
  if (known) return vote(known, true);
  const now = Date.now();
  lastSent = now;
  try {
    // First, so that deleting everything finds it also after a lost answer.
    storage.setItemSync(REPORTED, '1');
    const report = await sendReport(cloud, kind, draft.at, now);
    passing.know(report.id);
    change({ reports: [...state.reports, report] });
  } catch (error) {
    lastSent = -Infinity;
    failed(error);
    reportNotSent();
  }
}

export async function vote(report: Report, there: boolean) {
  const cloud = cloudIfWanted();
  passing.know(report.id);
  if (state.question?.id === report.id) change({ question: undefined });
  if (!cloud) return;
  try {
    await sendVote(cloud, report.id, there);
  } catch (error) {
    failed(error);
    // Refused: this phone marked it or has answered before, or it is gone.
    if (!(error instanceof Denied)) reportNotSent();
    return;
  }
  const now = Date.now();
  const counted = state.reports.map((one) => {
    if (one.id !== report.id) return one;
    return there ? { ...one, yes: one.yes + 1, no: 0, at: now } : { ...one, no: one.no + 1 };
  });
  change({ reports: counted.filter((one) => isStanding(one, now)) });
}

/** For deleting all data. Throws while something is left in the database, so that it is tried again. */
export async function forgetReports() {
  const cloud = sharingConfig();
  clearTimeout(sending);
  clearTimeout(asking);
  storage.removeItemSync(ANSWER);
  passing = new Passing();
  // The database keeps the record for a minute, and the account is forgotten next.
  const wait = lastSent + AGAIN_MS + 1000 - Date.now();
  [lastRead, lastSent] = [-Infinity, -Infinity];
  change({ reports: [], draft: undefined, question: undefined, ahead: undefined });
  if (!cloud || !storage.getItemSync(REPORTED)) return;
  if (wait > 0) await new Promise((done) => setTimeout(done, wait));
  await eraseReporter(cloud);
  storage.removeItemSync(REPORTED);
}
