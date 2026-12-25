import Storage from 'expo-sqlite/kv-store';
import { readHistory, subscribe } from '../db/history';
import type { BodyType } from '../db/rules';
import { markWidgetSent } from '../tracking/store';
import { currentLocationProblem, onLocationProblemChanged } from '../tracking/tracker';
import { testBridge } from '../tracking/routeSource';
import FuelWidget from './FuelWidget';
import { copyCarImages, deleteCarImages, type CarImages } from './pictures';
import { locationWarning, NO_CAR, widgetTimeline } from './widgetContent';

const copied = new Map<BodyType, CarImages>();

/** While only the trip in progress changes, the widget is updated this often at most. */
const TRIP_UPDATE_MS = 10 * 60_000;
/** When the widget was last sent, and what it showed then apart from the trip in progress. */
let last: { at: number; finished: string } | undefined;
/** Whether the widget was asked for a car, and there has been none since. */
let askedForCar = false;

/** The location warning the widget was last sent with, kept for the next launch. */
const WARNING_KEY = 'widgetWarning';

const report = (error: unknown) => console.error('Widget not updated', error);

// Keeping the warning is only a convenience, so a store that fails is never in the widget's way.
function keptWarning(): string | undefined {
  try {
    return Storage.getItemSync(WARNING_KEY) ?? undefined;
  } catch (error) {
    console.warn('Widget warning not read', error);
  }
}

function keepWarning(warning: string | undefined) {
  if (warning === keptWarning()) return;
  try {
    if (warning) Storage.setItemSync(WARNING_KEY, warning);
    else Storage.removeItemSync(WARNING_KEY);
  } catch (error) {
    console.warn('Widget warning not kept', error);
  }
}

/**
 * Takes the place of everything an earlier car left on the widget, later texts included. The next
 * car is sent at once, even when it looks like the last one.
 */
function askForCar(): void {
  last = undefined;
  FuelWidget.updateTimeline([{ date: new Date(), props: NO_CAR }]);
  askedForCar = true;
  keepWarning(undefined);
}

/**
 * Sends the widget what it shows now. It is sent before this returns, so that iOS can't suspend
 * the app in between, except when the car images have to be copied first: on the first send after
 * every launch, as `copied` is only kept in memory, and after a change of body type. A failure is
 * only logged, because nothing here may stop a trip from being saved.
 *
 * New points of a trip in progress are held back for a while. They need no timer to get out later:
 * the end of the trip is a change too. A change of the location warning is not held back.
 *
 * Right after a launch iOS has not answered about location yet. Until it has, the widget keeps the
 * warning it was last sent with, so that an update time doesn't take its place for a moment.
 */
function update(): void | Promise<void> {
  try {
    const history = readHistory();
    if (!history) {
      // Once is enough: points of a trip change the history without a car too, and iOS only
      // allows so many updates a day.
      if (!askedForCar) askForCar();
      return;
    }
    askedForCar = false;
    const body = history.car.bodyType;
    const images = copied.get(body);
    if (!images) {
      // The images must be there before the content that points at them.
      return copyCarImages(body).then((copy) => {
        copied.set(body, copy);
        return update();
      }, report);
    }
    const problem = currentLocationProblem();
    const warning = problem === undefined ? keptWarning() : locationWarning(problem);
    const now = Date.now();
    const finished = JSON.stringify({
      ...history,
      trips: history.trips.filter((trip) => trip.id !== null),
      warning,
    });
    // A clock that was moved back doesn't count as too soon.
    const soon = last && now >= last.at && now - last.at < TRIP_UPDATE_MS;
    if (soon && last?.finished === finished) return;
    FuelWidget.updateTimeline(
      widgetTimeline(history, now, warning).map(({ at, content }) => ({
        date: new Date(at),
        props: { ...content, images },
      })),
    );
    last = { at: now, finished };
    markWidgetSent(now);
    keepWarning(warning);
  } catch (error) {
    report(error);
  }
}

/**
 * Puts the widget back to asking for a car and removes the car pictures from the folder it shares
 * with the app. Throws when it can't, unlike an ordinary update, so that deleting can say so.
 */
export function clearWidget(): void {
  if (testBridge) return; // its widgets are emptied by the change itself
  // A new car may be there already, when a deletion that was interrupted is finished at a launch.
  if (readHistory()) return;
  // First the content, so that the widget never points at a picture that is gone.
  askForCar();
  copied.clear();
  deleteCarImages();
}

/**
 * Keeps the widget up to date from now on, also with the location warning, and sends it the
 * current content. Not tied to React, so it also works when iOS launches the app in the background.
 */
export function startWidgetUpdates() {
  if (testBridge) return; // the test project has its own widgets, see driveTest.ts
  subscribe(update);
  onLocationProblemChanged(update);
  return update();
}
