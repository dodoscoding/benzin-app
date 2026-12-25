import { autoPhoto } from './autoPhoto';
import { red, type Finish } from './garage';

/** The picture for a model, or none. It keeps its colour when it is one of `kept`. */
export function photoFor(name: string, year?: number, kept: (Finish | undefined)[] = []) {
  const photo = autoPhoto(name, year);
  if (!photo) return undefined;
  return kept.find((finish) => finish?.id === photo.id) ?? { id: photo.id, color: red };
}

/**
 * The picture while the driver types a name. A model's name brings its picture. Any other name, such
 * as a nickname, leaves the one that was `chosen`: saved with the car or picked in the garage.
 */
export const photoWhileTyping = (name: string, shown?: Finish, chosen?: Finish) =>
  photoFor(name, undefined, [shown, chosen]) ?? chosen;
