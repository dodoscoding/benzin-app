import { widgetContent } from './widgetContent';
import type { CarHistory } from '../fuel/historySource';
import { fuelState } from '../fuel/fuelState';
import { fuelDisplay, latestTrip, tankDisplay } from '../screens/main';
import { number } from '../screens/trips';

import { artworkFor } from './artwork';
import type { Finish } from '../garage/garage';
export function snapshot(history: CarHistory | null, finish?: Finish) {
  if (!history)
    return {
      ...artworkFor(),
      body: '',
      fraction: '',
      percent: '',
      low: '',
      name: 'Benzin',
      range: 'Aracını ekle',
      remaining: '',
      last: '',
    };
  const { estimate, trips } = fuelState(history);
  const display = fuelDisplay(estimate.fuel, history.car.tankLitres);
  const tank = tankDisplay(estimate.fuel?.litres ?? null, history.car.tankLitres);
  const trip = latestTrip(trips);
  const { stamp, updated } = widgetContent(history, Date.now());
  return {
    ...artworkFor(finish),
    stamp,
    updated,
    body: history.car.bodyType,
    fraction: tank.percent === null ? '' : String(tank.target),
    percent: tank.percent ?? '',
    low: display.low ? 'yes' : '',
    name: history.car.name,
    range: display.km === null ? 'Seviye gir' : '~' + display.km + ' km',
    remaining: display.litres?.left ?? '',
    last: trip
      ? (trip.id === null ? 'Sürüş ' : 'Son sürüş ') + number(trip.distanceKm, 1) + ' km'
      : '',
  };
}
