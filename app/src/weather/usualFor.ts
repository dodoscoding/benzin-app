import { bodyTypeOf, cars } from '../db/fleet';
import { savedFinish } from '../garage/GarageScreen';
import { findCar } from '../garage/garage';
import { usualPressures } from './recommend';

/** The usual pressures of a saved car, known by its own name and by its garage photo. */
export function usualFor(carId: number) {
  const name = cars().find((car) => car.id === carId)?.name ?? '';
  const model = findCar(savedFinish(carId)?.id)?.name ?? '';
  return usualPressures(`${name} ${model}`, bodyTypeOf(carId));
}
