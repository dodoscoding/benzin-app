import { AppState } from 'react-native';
import storage from 'expo-sqlite/kv-store';
import { audioRoute, paired, selected, photoKey } from '../vehicle';
import { findCar } from '../garage/garage';
import { vehicleTrips } from '../tracking/store';
import FuelWidget, { drive } from './FuelWidget';

let pending = Promise.resolve();
export function publish() {
  const finish = selected();
  const car = findCar(finish?.id);
  const connected = !!finish && paired(audioRoute.current())?.id === finish.id;
  const { last, current, count } = vehicleTrips(finish?.id);
  const trip = current ?? last;
  const props = {
    name: car ? car.name + ' · ' + car.year : 'Garajdan araç seç',
    photo: finish ? (storage.getItemSync(photoKey(finish)) ?? '') : '',
    connected,
    status: connected ? 'Bağlı' : current ? 'Sürüş' : 'Benzin',
    km: trip ? trip.distanceKm.toFixed(1).replace('.', ',') + ' km' : '— km',
    detail: trip
      ? (current ? 'Şimdi' : 'Son sürüş') + ' · ' + Math.round(trip.averageMovingKmh) + ' km/sa'
      : count + ' yolculuk',
  };
  FuelWidget.updateSnapshot(props);
  pending = pending
    .then(async () => {
      const [active, ...extra] = drive.getInstances();
      for (const item of extra) await item.end('immediate');
      if (!connected) await active?.end('immediate');
      else if (active) await active.update(props);
      else if (AppState.currentState === 'active') drive.start(props);
    })
    .catch((error) => console.warn('Canlı Etkinlik', error));
  return pending;
}
