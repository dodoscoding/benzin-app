import { widgetContent } from '../widget/widgetContent';
import { tankDisplay } from './main';
import { EXAMPLE } from './tutorialExample';

export const EXAMPLE_LITRES = 34;

/**
 * What the example widget and the main screen behind it say at the time `now`, in the real widget's
 * own words. It only makes texts: nothing is sent to the widget.
 */
export function exampleWidget(now: number) {
  const content = widgetContent(
    {
      car: {
        name: 'C 200',
        bodyType: 'sedan',
        tankLitres: EXAMPLE.tankLitres,
        averageConsumption: EXAMPLE.per100Km,
      },
      trips: [],
      fillUps: [],
      odometerReadings: [],
      levelReadings: [{ time: now, level: EXAMPLE_LITRES / EXAMPLE.tankLitres }],
    },
    now,
  );
  const tank = tankDisplay(EXAMPLE_LITRES, EXAMPLE.tankLitres).label.toLowerCase();
  return {
    ...content,
    /** The main screen for VoiceOver, as one sentence. */
    screenLabel: `${content.name}, tahmini menzil yaklaşık ${content.range.slice(1)} km, ${tank}`,
  };
}

type Size = { width: number; height: number };

/** The transform that lays the whole screen exactly over the widget, from where it grows. */
export function growFrom(widget: Size & { x: number; y: number }, screen: Size) {
  return {
    translateX: widget.x + widget.width / 2 - screen.width / 2,
    translateY: widget.y + widget.height / 2 - screen.height / 2,
    scaleX: widget.width / screen.width,
    scaleY: widget.height / screen.height,
  };
}
