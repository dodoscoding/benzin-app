import { readHistory, subscribe } from '../db/history';
import type { BodyType } from '../db/rules';
import { markWidgetSent } from '../tracking/store';
import FuelWidget from './FuelWidget';
import { copyCarPictures, type CarPictures } from './pictures';
import { NO_CAR, widgetContent } from './widgetContent';

const copied = new Map<BodyType, CarPictures>();

const report = (error: unknown) => console.error('Widget not updated', error);

/**
 * Sends the widget what it shows now. It is sent before this returns, so that iOS can't suspend
 * the app in between, except the first time a car's pictures have to be copied. A failure is only
 * logged, because nothing here may stop a trip from being saved.
 */
function update(): void | Promise<void> {
  try {
    const history = readHistory();
    // In place of what an earlier car left there.
    if (!history) return FuelWidget.updateSnapshot(NO_CAR);
    const body = history.car.bodyType;
    const car = copied.get(body);
    if (!car) {
      // The pictures must be there before the content that points at them.
      return copyCarPictures(body).then((pictures) => {
        copied.set(body, pictures);
        return update();
      }, report);
    }
    const now = Date.now();
    FuelWidget.updateSnapshot({ ...widgetContent(history, now), car });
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
