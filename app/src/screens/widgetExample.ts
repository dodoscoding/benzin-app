import type { SavedCar } from '../db/rules';
import { widgetContent } from '../widget/widgetContent';

/**
 * What the widget at the end of the tutorial says at the time `now`: the driver's car with a full
 * tank, in the real widget's own words. It only makes texts: nothing is sent to the widget.
 */
export function exampleWidget(car: SavedCar, now: number) {
  return widgetContent(
    {
      car,
      trips: [],
      fillUps: [],
      odometerReadings: [],
      levelReadings: [{ time: now, level: 1 }],
    },
    now,
  );
}

export type Place = { x: number; y: number; width: number; height: number };

/**
 * The transform that lays a thing at `to` over its place at `from`, where its flight starts.
 * Nothing when either place was not measured.
 */
export function flightFrom(from: Place, to: Place) {
  if (!(from.width > 0 && from.height > 0 && to.width > 0 && to.height > 0)) return undefined;
  return {
    translateX: from.x + from.width / 2 - (to.x + to.width / 2),
    translateY: from.y + from.height / 2 - (to.y + to.height / 2),
    // By height: the two ranges differ in width.
    scale: from.height / to.height,
  };
}
