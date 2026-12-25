import { NativeModule, requireNativeModule } from 'expo';
import storage from 'expo-sqlite/kv-store';
import { findCar, readFinish, type Finish } from './garage/garage';

export type Route = { uid: string; name: string; kind: string };
declare class CarRoute extends NativeModule<{ changed: () => void }> {
  current(): Route | null;
  photo(key: string, png: string): Promise<string | null>;
}
export const audioRoute = requireNativeModule<CarRoute>('CarRoute');
export const selection = 'garage.v1.selection';
export const selected = () => readFinish(storage.getItemSync(selection));
const pairKey = (route: Route) => 'garage.route.' + route.uid;
export function paired(route: Route | null) {
  if (!route) return undefined;
  const finish = readFinish(storage.getItemSync(pairKey(route)));
  if (!finish) return undefined;
  return (
    readFinish(
      JSON.stringify({ id: finish.id, color: storage.getItemSync('garage.v1.color.' + finish.id) }),
    ) ?? finish
  );
}
export function pair(route: Route, finish?: Finish) {
  if (finish) storage.setItemSync(pairKey(route), JSON.stringify(finish));
  else storage.removeItemSync(pairKey(route));
}
export function syncRoute() {
  const route = audioRoute.current();
  const car = paired(route);
  if (car && findCar(car.id)) storage.setItemSync(selection, JSON.stringify(car));
  return route;
}
export const photoKey = (car: Finish) => car.id + car.color;
