import BackgroundGeolocation from 'react-native-background-geolocation';
import { removeLocationTraces } from '../modules/location-traces';
import { changed } from './db/changes';
import { compactDatabase, emptyTables } from './db/deleteAll';
import { stationQuestions } from './driveTest';
import { deleteExportFiles } from './export/exportFile';
import { removeAllNotifications } from './stations/notifications';
import { whileTrackingStopped } from './tracking/tracker';
import { clearWidget } from './widget/updateWidget';

/** 'incomplete': something may be left. 'nothingDeleted': tracking could not be stopped. */
export type DeletionResult = 'deleted' | 'incomplete' | 'nothingDeleted';

/** A part that fails is only logged here, so that the other parts still run. */
async function remove(): Promise<DeletionResult> {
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
    stationQuestions.forget();
    await attempt('history in memory', changed);
  }
  await attempt('database files', compactDatabase);
  await attempt('positions of the library', () => BackgroundGeolocation.destroyLocations());
  await attempt('log of the library', () => BackgroundGeolocation.logger.destroyLog());
  await attempt('what the library left behind', removeLocationTraces);
  await attempt('notifications', removeAllNotifications);
  await attempt('export files', deleteExportFiles);
  // While the car is still there, the widget goes on showing it.
  if (emptied) await attempt('widget', clearWidget);
  return result;
}

let running: Promise<DeletionResult> | undefined;

/**
 * Deletes the driver's data for good. Tracking stops first and stays off, and nothing is deleted
 * while it can't be stopped. Calling again while it runs gives the same run. Deleting again after
 * 'incomplete' is safe. No screen that reads the history may be shown meanwhile.
 */
export function deleteAllData(): Promise<DeletionResult> {
  running ??= whileTrackingStopped(remove)
    .catch((error): DeletionResult => {
      console.error('Tracking not stopped, so nothing was deleted', error);
      return 'nothingDeleted';
    })
    .finally(() => {
      running = undefined;
    });
  return running;
}
