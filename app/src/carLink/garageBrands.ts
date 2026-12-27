import { cars } from '../db/fleet';
import { savedFinish } from '../garage/GarageScreen';
import { findCar } from '../garage/garage';
import { brandOf } from './brands';

/** The cars in the garage, each with its maker where its picture or name tells it. */
export const garageBrands = () =>
  cars().map(({ id, name }) => ({
    id,
    name,
    brand: brandOf(findCar(savedFinish(id)?.id)?.name ?? '', name),
  }));
