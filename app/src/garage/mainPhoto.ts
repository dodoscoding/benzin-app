import storage from 'expo-sqlite/kv-store';
import { usualStance, type Stance } from '../screens/stance';
import { cacheKey, renderedPhotoKey } from './garageStore';
import { findWheels } from './findWheels';
import { loadBase, paint, pixelsOf, stanceOf, type Finish } from './garage';
import { movingParts, type MovingParts } from './movingParts';

type Base = { id: string; png: string; cached: boolean };
/** `wheels` is only there for a photo that moving.json doesn't have: null when none were found. */
type Photo = { uri: string; stance: Stance; wheels?: MovingParts['wheels'] | null };

function validWheels(wheels: unknown) {
  return (
    wheels === null ||
    (Array.isArray(wheels) &&
      wheels.length === 2 &&
      wheels.every((w) => Array.isArray(w) && w.length === 4 && w.every(Number.isFinite)))
  );
}

function validStance(stance?: Stance) {
  return (
    stance &&
    [stance.left, stance.near, stance.right].every(
      (point) => Number.isFinite(point?.x) && Number.isFinite(point?.y),
    )
  );
}

async function savedPhoto(id: string, color: string): Promise<(Finish & Photo) | undefined> {
  try {
    const raw = await storage.getItemAsync(renderedPhotoKey);
    const saved = raw && JSON.parse(raw);
    if (
      saved?.id === id &&
      saved.color === color &&
      saved.uri?.startsWith('data:image/png;base64,iVBORw0KGgo') &&
      validStance(saved.stance)
    ) {
      const { uri, stance, wheels } = saved;
      return { id, color, uri, stance, ...(validWheels(wheels) && { wheels }) };
    }
  } catch {
    // A damaged or unavailable cache is a miss.
  }
}

/** Previews use the source so they can change colour. Only the saved car asks for its finish. */
export async function loadPhoto(
  id: string,
  {
    savedColor,
    root,
    signal,
    retry,
    wheels,
  }: {
    savedColor?: string;
    root: string;
    signal: AbortSignal;
    retry: boolean;
    /** The wheels are to turn: a saved photo from before they were looked for is painted again. */
    wheels?: boolean;
  },
): Promise<Base | (Finish & Photo)> {
  if (!retry) {
    const photo = savedColor ? await savedPhoto(id, savedColor) : undefined;
    const again = wheels && photo && !('wheels' in photo) && !movingParts(id);
    if (photo && !again) return photo;
    const cached = await storage.getItemAsync(cacheKey + '.' + id).catch(() => null);
    const value = cached ?? (await storage.getItemAsync(cacheKey).catch(() => null));
    if (value?.startsWith(id + ':'))
      return { id, png: value.slice(id.length + 1), cached: !!cached };
    if (photo) return photo;
  }
  signal.throwIfAborted();
  return { id, png: await loadBase(id, root, signal), cached: false };
}

export function mainPhoto(
  { id, color }: Finish,
  source: string,
  { opening }: { opening: boolean },
): Photo | undefined {
  // PNG decoding and painting share the opening's JS frame clock.
  if (opening) return;
  const uri = 'data:image/png;base64,' + paint(source, color);
  const pixels = pixelsOf(source);
  const stance = stanceOf(pixels) ?? usualStance;
  const photo = {
    uri,
    stance,
    ...(!movingParts(id) && { wheels: findWheels(pixels, stance) ?? null }),
  };
  try {
    storage.setItemSync(renderedPhotoKey, JSON.stringify({ id, color, ...photo }));
  } catch {
    // The picture can still be shown for this launch.
  }
  return photo;
}
