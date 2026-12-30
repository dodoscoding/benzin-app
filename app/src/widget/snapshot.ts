import { widgetTimeline } from "./widgetContent";
import type { CarHistory } from "../fuel/historySource";
import { fuelState } from "../fuel/fuelState";
import { fuelDisplay, latestTrip, tankDisplay } from "../screens/main";
import { number, type Drive } from "../screens/trips";

import { artworkFor } from "./artwork";
import { driveCard } from "./driveCard";
import type { StartPlace } from "./startPlace";
import type { Finish } from "../garage/garage";
import { laterScenes, savedScene, skyPlace } from "../screens/savedScene";
import { skyUrl } from "../weather/forecast";
import { t } from "../i18n";

/**
 * What the widgets show of a car, as texts. `later` holds the texts that change by themselves
 * after midnight, and `roads` the roads that come with the weather and the time of day, because the
 * app may not run by then. At `sky` the widgets get a newer forecast themselves, if they may.
 */
export function snapshot(
  history: CarHistory | null,
  finish?: Finish,
  warning?: string,
  startOf?: (trip: Drive) => StartPlace | null,
) {
  // The road of the main screen, on which the widgets show the car.
  const scene = savedScene();
  const roads = JSON.stringify(
    laterScenes().map(({ at, scene }) => ({ at: at / 1000, scene })),
  );
  const place = skyPlace();
  const sky = place && skyUrl(place);
  if (!history)
    return {
      scene,
      roads,
      sky,
      ...artworkFor(),
      body: "",
      fraction: "",
      percent: "",
      low: "",
      name: t("Benzin"),
      range: t("Aracını ekle"),
      remaining: "",
      last: "",
      line: "",
      label: "",
      later: "",
      ...driveCard([]),
    };
  const { estimate, trips } = fuelState(history);
  const display = fuelDisplay(estimate.fuel, history.car.tankLitres);
  const tank = tankDisplay(
    estimate.fuel?.litres ?? null,
    history.car.tankLitres,
  );
  const trip = latestTrip(trips);
  const [now, ...later] = widgetTimeline(history, Date.now(), warning);
  const { stamp, updated, line, range, label } = now!.content;
  return {
    ...artworkFor(finish),
    scene,
    roads,
    sky,
    stamp,
    updated,
    line,
    label,
    later: JSON.stringify(
      later.map(({ at, content }) => ({
        at: at / 1000,
        stamp: content.stamp,
        updated: content.updated,
        line: content.line,
        label: content.label,
      })),
    ),
    body: history.car.bodyType,
    fraction: tank.percent === null ? "" : String(tank.target),
    percent: tank.percent ?? "",
    low: display.low ? "yes" : "",
    name: history.car.name,
    range: range ? range + " km" : t("Seviye gir"),
    remaining: display.litres?.left ?? "",
    last: trip
      ? t(trip.id === null ? "Sürüş {km} km" : "Son sürüş {km} km", {
          km: number(trip.distanceKm, 1),
        })
      : "",
    ...driveCard(trips, startOf),
  };
}
