import { Image, type ImageStyle } from 'react-native';
import { bodyTypeOf } from '../db/fleet';
import { GarageImage, savedFinish } from '../garage/GarageScreen';

export const drawings = {
  sedan: require('./cars/sedan.png'),
  hatchback: require('./cars/hatchback.png'),
  suv: require('./cars/suv.png'),
};

/** A saved car's garage photo, or the drawing of its body type where there is none. */
export function CarPhoto({ carId, style }: { carId: number; style: ImageStyle }) {
  const finish = savedFinish(carId);
  const drawing = (
    <Image
      accessible={false}
      source={drawings[bodyTypeOf(carId)]}
      resizeMode="contain"
      style={style}
    />
  );
  if (!finish) return drawing;
  return (
    <GarageImage
      key={finish.id + finish.color}
      finish={finish}
      style={style}
      fallback={drawing}
    />
  );
}
