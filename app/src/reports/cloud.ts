/** What drivers mark on the map, in the Firebase project that also carries the shared cars. */
import { changeReports, Denied, readReports, signIn } from '../sharedCar/cloud';
import type { SharingConfig } from '../sharedCar/config';
import { randomId } from '../sharedCar/seal';
import type { Position } from '../tracking/trip';
import { DELETE_AFTER_MS, reportsFrom, type Report, type ReportKind } from './reports';

/** What the database gives at once, and more than there ever are on the island. */
const MOST = 200;
const NOW = { '.sv': 'timestamp' };
const ONE_MORE = { '.sv': { increment: 1 } };

/** About 10 m, which is no more than a phone knows. */
const rounded = (degrees: number) => Math.round(degrees * 1e4) / 1e4;

/** Whoever reads also deletes what has ended: there is no server for it. */
export async function fetchReports(cloud: SharingConfig, now: number): Promise<Report[]> {
  const found = reportsFrom(await readReports(cloud, MOST), now);
  const over = found.filter(({ at }) => now - at > DELETE_AFTER_MS + 60_000);
  if (over.length) {
    const values = Object.fromEntries(
      over.flatMap(({ id }) => [
        [`reports/${id}`, null],
        [`votes/${id}`, null],
      ]),
    );
    // Another phone may have done it a moment ago.
    await changeReports(cloud, values).catch((error) => {
      if (!(error instanceof Denied)) throw error;
    });
  }
  return found.filter((one) => !over.includes(one));
}

export async function sendReport(
  cloud: SharingConfig,
  kind: ReportKind,
  at: Position,
  now: number,
): Promise<Report> {
  const { uid } = await signIn(cloud);
  const id = randomId();
  const [latitude, longitude] = [rounded(at.latitude), rounded(at.longitude)];
  await changeReports(cloud, {
    [`reports/${id}`]: { kind, lat: latitude, lon: longitude, at: NOW, yes: 0, no: 0 },
    [`reporters/${uid}`]: { last: id, at: NOW },
  });
  return { id, kind, latitude, longitude, at: now, yes: 0, no: 0 };
}

export async function sendVote(cloud: SharingConfig, id: string, there: boolean) {
  const { uid } = await signIn(cloud);
  await changeReports(cloud, {
    [`votes/${id}/${uid}`]: there ? 'yes' : 'no',
    ...(there
      ? { [`reports/${id}/yes`]: ONE_MORE, [`reports/${id}/no`]: 0, [`reports/${id}/at`]: NOW }
      : { [`reports/${id}/no`]: ONE_MORE }),
  });
}

/** Removes which report this phone sent last. The reports themselves say nothing about it. */
export async function eraseReporter(cloud: SharingConfig) {
  const { uid } = await signIn(cloud);
  await changeReports(cloud, { [`reporters/${uid}`]: null });
}
