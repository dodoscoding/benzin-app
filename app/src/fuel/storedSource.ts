import {
  addFillUpWithLevel,
  fillUps,
  levelReadings,
  odometerReadings,
  readHistory,
  setNotMyCar,
  subscribe,
  unknownTrips,
} from '../db/history';
import { withPlaces } from '../places/store';
import { readRoute } from '../tracking/store';
import type { HistorySource } from './historySource';

/** The history stored on the phone. Only for use once a car is saved, which can't be undone. */
export const storedSource: HistorySource = {
  read() {
    const history = readHistory();
    if (!history) throw new Error('No car is saved');
    return history;
  },
  subscribe,
  addFillUp: (fillUp, levelBefore) =>
    levelBefore === undefined ? fillUps.add(fillUp) : addFillUpWithLevel(fillUp, levelBefore),
  changeFillUp: fillUps.change,
  removeFillUp: fillUps.remove,
  addLevelReading: levelReadings.add,
  addOdometerReading: odometerReadings.add,
  setNotMyCar,
  readRoute,
  unknownTrips,
  withPlaces,
};
