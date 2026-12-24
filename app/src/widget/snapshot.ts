import type { CarHistory } from '../fuel/historySource';
import { fuelState } from '../fuel/fuelState';
import { fuelDisplay, latestTrip } from '../screens/main';
import { number } from '../screens/trips';

export function snapshot(history: CarHistory | null) {
  if (!history) return { name: 'Benzin', range: 'Aracını ekle', remaining: '', last: '' };
  const { estimate, trips } = fuelState(history);
  const display = fuelDisplay(estimate.fuel, history.car.tankLitres);
  const trip = latestTrip(trips);
  return {
    name: history.car.name,
    range: display.km === null ? 'Seviye gir' : '~' + display.km + ' km',
    remaining: display.litres?.left ?? '',
    last: trip
      ? (trip.id === null ? 'Sürüş ' : 'Son sürüş ') + number(trip.distanceKm, 1) + ' km'
      : '',
  };
}
