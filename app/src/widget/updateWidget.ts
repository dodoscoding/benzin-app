import { readHistory, subscribe } from '../db/history';
import type { BodyType } from '../db/rules';
import { markWidgetSent } from '../tracking/store';
import FuelWidget from './FuelWidget';
import { copyCarImages, type CarImages } from './pictures';
import { NO_CAR, widgetTimeline } from './widgetContent';

const copied = new Map<BodyType, CarImages>();

/** While only the trip in progress changes, the widget is updated this often at most. */
const TRIP_UPDATE_MS = 10 * 60_000;
/** When the widget was last sent, and the history without the trip in progress at that time. */
let last: { at: number; finished: string } | undefined;
/** Whether the widget was asked for a car, and there has been none since. */
let askedForCar = false;

const report = (error: unknown) => console.error('Widget not updated', error);

/**
 * Sends the widget what it shows now. It is sent before this returns, so that iOS can't suspend
 * the app in between, except when the car images have to be copied first: on the first send after
 * every launch, as `copied` is only kept in memory, and after a change of body type. A failure is
 * only logged, because nothing here may stop a trip from being saved.
 *
 * New points of a trip in progress are held back for a while. They need no timer to get out later:
 * the end of the trip is a change too.
 */
function update(): void | Promise<void> {
  try {
    const history = readHistory();
    if (!history) {
      // In place of everything an earlier car left there, later texts included. The next car is
      // sent at once, even when it looks like the last one.
      last = undefined;
      // Once is enough: points of a trip change the history without a car too, and iOS only
      // allows so many updates a day.
      if (askedForCar) return;
      FuelWidget.updateTimeline([{ date: new Date(), props: NO_CAR }]);
      askedForCar = true;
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
    const now = Date.now();
    const finished = JSON.stringify({
      ...history,
      trips: history.trips.filter((trip) => trip.id !== null),
    });
    // A clock that was moved back doesn't count as too soon.
    const soon = last && now >= last.at && now - last.at < TRIP_UPDATE_MS;
    if (soon && last?.finished === finished) return;
    FuelWidget.updateTimeline(
      widgetTimeline(history, now).map(({ at, content }) => ({
        date: new Date(at),
        props: { ...content, images },
      })),
    );
    last = { at: now, finished };
    markWidgetSent(now);
  } catch (error) {
    report(error);
  }
}

/**
 * Keeps the widget up to date from now on, and sends it the current content. Not tied to React,
 * so it also works when iOS launches the app in the background.
 */
export function startWidgetUpdates() {
  subscribe(update);
  return update();
}
