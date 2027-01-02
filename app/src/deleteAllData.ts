import Storage from 'expo-sqlite/kv-store';
import { forgetAccounts } from './carLink/accounts';
import { forgetLiveFuel } from './liveFuel/store';
import { removeLocationTraces } from '../modules/location-traces';
import { changed } from './db/changes';
import { compactDatabase, emptyTables } from './db/deleteAll';
import { readHistory } from './db/history';
import { stationQuestions } from './driveTest';
import { deleteExportFiles } from './export/exportFile';
import { deleteGarage } from './garage/garageStore';
import { removeAllNotifications } from './stations/notifications';
import { setOnlyPaired } from './tracking/onlyPaired';
import { setPaused } from './tracking/pause';
import { forgetTrackingLog } from './tracking/trackingLog';
import { destroyLibraryData, stopTrackingThen } from './tracking/tracker';
import { forgetSharing } from './sharedCar/sync';
import { forgetReports } from './reports/watch';
import { forgetSensors } from './tyreSensors/store';
import { forgetWeatherAnswer } from './weather/consent';
import { forgetSky } from './screens/savedScene';
import { forgetTyreChecks } from './weather/tyreStore';
import { clearWidget } from './widget/updateWidget';

/** 'incomplete': something may be left. 'nothingDeleted': tracking could not be stopped. */
export type DeletionResult = 'deleted' | 'incomplete' | 'nothingDeleted';

/** Kept outside the database, from before anything is deleted until everything is. */
const UNDER_WAY_KEY = 'deletionUnderWay';

// A mark that can't be written or read must never keep the driver from deleting.
function markUnderWay(underWay: boolean) {
  try {
    if (underWay) Storage.setItemSync(UNDER_WAY_KEY, '1');
    else Storage.removeItemSync(UNDER_WAY_KEY);
  } catch (error) {
    console.warn('Deletion mark not written', error);
  }
}

function isUnderWay(): boolean {
  try {
    return Storage.getItemSync(UNDER_WAY_KEY) !== null;
  } catch (error) {
    console.warn('Deletion mark not read', error);
    return false;
  }
}

/** A part that fails is only logged here, so that the other parts still run. */
async function remove(goOn: () => Promise<void>): Promise<DeletionResult> {
  markUnderWay(true);
  let result: DeletionResult = 'deleted';
  const attempt = async (what: string, part: () => unknown) => {
    try {
      await part();
      return true;
    } catch (error) {
      console.error(`Not deleted: ${what}`, error);
      result = 'incomplete';
      return false;
    }
  };
  const emptied = await attempt('history', emptyTables);
  if (emptied) {
    // First: a car saved from here on may come with a new picture.
    await attempt('garage', deleteGarage);
    await attempt('tracking choice', () => setPaused(false));
    await attempt('choice of drives', () => setOnlyPaired(false));
    await attempt('station questions in memory', () => stationQuestions.forget());
    await attempt('history in memory', changed);
  }
  await attempt('database files', compactDatabase);
  await attempt('positions and log of the library', destroyLibraryData);
  await attempt('what the library left behind', removeLocationTraces);
  await attempt('tracking log', forgetTrackingLog);
  await attempt('notifications', removeAllNotifications);
  await attempt('export files', deleteExportFiles);
  // While its account is still there.
  await attempt('reports on the map', forgetReports);
  // Before the database could give the number of a shared car to a new one.
  await attempt('shared cars', forgetSharing);
  await attempt('car accounts', forgetAccounts);
  await attempt('automatic reading', forgetLiveFuel);
  await attempt('tyre sensors', forgetSensors);
  await attempt('tyre checks', forgetTyreChecks);
  await attempt('weather answer', forgetWeatherAnswer);
  await attempt('weather of the scene', forgetSky);
  // While the car is still there, the widget goes on showing it and trips go on being recorded.
  if (emptied) await attempt('widget', clearWidget);
  else await attempt('tracking', goOn);
  if (result === 'deleted') markUnderWay(false);
  return result;
}

let running: Promise<DeletionResult> | undefined;

/**
 * Deletes the driver's data for good. Tracking stops first and stays off, unless the history could
 * not be deleted, and nothing is deleted while it can't be stopped. Calling again while it runs gives
 * the same run. Deleting again after 'incomplete' is safe. No screen that reads the history may be
 * shown meanwhile.
 */
export function deleteAllData(): Promise<DeletionResult> {
  running ??= stopTrackingThen(remove)
    .catch((error): DeletionResult => {
      console.error('Tracking not stopped, so nothing was deleted', error);
      return 'nothingDeleted';
    })
    .finally(() => {
      running = undefined;
    });
  return running;
}

/**
 * Finishes a deletion that the app was killed in, or that left something behind. Call at every
 * launch, also one without a screen, before tracking may start: that waits its turn behind this.
 *
 * It only deletes while there is no car. With one, either nothing was deleted or a new car was saved
 * since, and what is there now stays.
 */
export async function finishDeletion(): Promise<void> {
  if (!isUnderWay()) return;
  if (readHistory()) return markUnderWay(false);
  await stopTrackingThen(async (goOn) => {
    // Asked again: a car may have been saved while tracking was stopping.
    if (readHistory()) markUnderWay(false);
    else await remove(goOn);
  });
}
