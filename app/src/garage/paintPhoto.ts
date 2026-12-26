import { carPaint } from '../../modules/car-paint';
import { stanceFrom, usualStance, type Stance } from '../screens/stance';
import { paint, readStance, red } from './garage';

/**
 * Paints a photo and finds its wheels' places on the ground, outside the JS thread where the app has
 * its native part. Without a colour, or in the photo's own red, the picture stays as it is.
 */
export async function paintPhoto(
  source: string,
  color?: string,
): Promise<{ png: string; stance: Stance }> {
  if (carPaint) {
    try {
      const { png, lowest, width, height } = await carPaint.paint(
        source,
        color && color !== red ? color : null,
      );
      return { png: png ?? source, stance: stanceFrom(lowest, width, height) ?? usualStance };
    } catch (e) {
      console.warn('Painting on the JS thread instead', e);
    }
  }
  return { png: color ? paint(source, color) : source, stance: readStance(source) ?? usualStance };
}
