import storage from 'expo-sqlite/kv-store';
import { usualStance, type Stance } from '../screens/stance';
import { cacheKey, renderedPhotoKey } from './garageStore';
import { loadBase, paint, readStance, type Finish } from './garage';

type Base = { id: string; png: string; cached: boolean };
type Photo = { uri: string; stance: Stance };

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
    )
      return { id, color, uri: saved.uri, stance: saved.stance };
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
  }: {
    savedColor?: string;
    root: string;
    signal: AbortSignal;
    retry: boolean;
  },
): Promise<Base | (Finish & Photo)> {
  if (!retry) {
    const photo = savedColor && (await savedPhoto(id, savedColor));
    if (photo) return photo;
    const cached = await storage.getItemAsync(cacheKey + '.' + id).catch(() => null);
    const value = cached ?? (await storage.getItemAsync(cacheKey).catch(() => null));
    if (value?.startsWith(id + ':'))
      return { id, png: value.slice(id.length + 1), cached: !!cached };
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
  const photo = {
    uri: 'data:image/png;base64,' + paint(source, color),
    stance: readStance(source) ?? usualStance,
  };
  try {
    storage.setItemSync(renderedPhotoKey, JSON.stringify({ id, color, ...photo }));
  } catch {
    // The picture can still be shown for this launch.
  }
  return photo;
}

const preparing = new Map<string, Promise<Photo | undefined>>();

/** The saved car's photo that is being made ready, if it is. */
export const preparingPhoto = ({ id, color }: Finish) => preparing.get(id + ':' + color);

/** Loads and paints the saved car's photo, once for all who ask while it is at it. */
export function preparePhoto(finish: Finish, root: string): Promise<Photo | undefined> {
  const running = preparingPhoto(finish);
  if (running) return running;
  const key = finish.id + ':' + finish.color;
  const ready = (async () => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const loaded = await loadPhoto(finish.id, {
        savedColor: finish.color,
        root,
        signal: controller.signal,
        retry: false,
      });
      if ('uri' in loaded) return loaded;
      // Painting takes the JS thread, so the screen is drawn first.
      await new Promise((drawn) => setTimeout(drawn, 60));
      return mainPhoto(finish, loaded.png, { opening: false });
    } finally {
      clearTimeout(timeout);
      preparing.delete(key);
    }
  })();
  preparing.set(key, ready);
  return ready;
}
