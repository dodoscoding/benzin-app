import storage from 'expo-sqlite/kv-store';
import type { Stance } from '../screens/stance';
import { cacheKey, renderedPhotoKey } from './garageStore';
import { findWheels } from './findWheels';
import { pixelsOf, type Finish } from './garage';
import { loadBase } from './loadBase';
import { movingParts, type MovingParts } from './movingParts';
import { paintPhoto } from './paintPhoto';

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

/** How long the source of an old saved photo is waited for, before it is shown as it is. */
const SOURCE_WAIT = 500;

/** The unpainted source in storage. */
async function storedBase(id: string): Promise<Base | undefined> {
  const cached = await storage.getItemAsync(cacheKey + '.' + id).catch(() => null);
  const value = cached ?? (await storage.getItemAsync(cacheKey).catch(() => null));
  if (value?.startsWith(id + ':')) return { id, png: value.slice(id.length + 1), cached: !!cached };
}

/** What the promise gives, or nothing when it takes too long. */
async function inTime<T>(promise: Promise<T>, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<undefined>((done) => {
    timer = setTimeout(() => done(undefined), ms);
  });
  try {
    return await Promise.race([promise, late]);
  } finally {
    clearTimeout(timer);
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
    /** The wheels are to turn: a saved photo without them comes with its source, for addWheels. */
    wheels?: boolean;
  },
): Promise<Base | (Finish & Photo & { source?: string })> {
  if (!retry) {
    const photo = savedColor ? await savedPhoto(id, savedColor) : undefined;
    if (photo) {
      if (!wheels || 'wheels' in photo || movingParts(id)) return photo;
      const base = await inTime(storedBase(id), SOURCE_WAIT);
      return base ? { ...photo, source: base.png } : photo;
    }
    const base = await storedBase(id);
    if (base) return base;
  }
  signal.throwIfAborted();
  return { id, png: await loadBase(id, root, signal), cached: false };
}

function save(photo: Finish & Photo) {
  try {
    storage.setItemSync(renderedPhotoKey, JSON.stringify(photo));
  } catch {
    // The picture can still be shown for this launch.
  }
}

/** Looks for the wheels of a saved photo in its source. The picture itself stays as it is. */
export function addWheels(photo: Finish & Photo, source: string): Finish & Photo {
  try {
    const found = { ...photo, wheels: findWheels(pixelsOf(source), photo.stance) ?? null };
    save(found);
    return found;
  } catch (e) {
    console.error('Wheels not found', e);
    return photo;
  }
}

export async function mainPhoto(
  { id, color }: Finish,
  source: string,
  {
    opening,
    wheels,
    uri,
    wanted,
  }: {
    opening: boolean;
    /** Looks for the wheels too, in a photo that moving.json doesn't have. */
    wheels?: boolean;
    /** The source already painted in this colour, so it isn't painted again. */
    uri?: string;
    /** Whether the car still has this photo once it is painted. If not, nothing is saved. */
    wanted?: () => boolean;
  },
): Promise<Photo | undefined> {
  // Finding wheels, and painting without the native part, share the opening's JS frame clock.
  if (opening) return;
  const { png, stance } = await paintPhoto(source, uri ? undefined : color);
  if (wanted && !wanted()) return;
  const photo: Photo = { uri: uri ?? 'data:image/png;base64,' + png, stance };
  if (wheels && !movingParts(id)) {
    try {
      photo.wheels = findWheels(pixelsOf(source), stance) ?? null;
    } catch (e) {
      console.error('Wheels not found', e);
      photo.wheels = null;
    }
  }
  save({ id, color, ...photo });
  return photo;
}

/** `working` settles when the work after loading starts, and stays open if there is none. */
const preparing = new Map<string, { ready: Promise<Photo | undefined>; working: Promise<void> }>();

/** The saved car's photo that is being made ready, if it is. */
export const preparingPhoto = ({ id, color }: Finish) => preparing.get(id + ':' + color)?.ready;

/** Loads and paints the saved car's photo, once for all who ask while it is at it. */
export function preparePhoto(
  finish: Finish,
  root: string,
  {
    uri,
    wanted,
    onWork,
  }: {
    /** The source already painted in this colour, so it isn't painted again. */
    uri?: string;
    /** Whether the car still has this photo once it is loaded. If not, nothing is saved. */
    wanted?: () => boolean;
    /** Called when the loaded photo is about to be worked on, which may hold up the JS thread. */
    onWork?: () => void;
  } = {},
): Promise<Photo | undefined> {
  const key = finish.id + ':' + finish.color;
  let job = preparing.get(key);
  if (!job) {
    let start!: () => void;
    const working = new Promise<void>((started) => (start = started));
    const ready = (async () => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      try {
        const loaded = await loadPhoto(finish.id, {
          savedColor: finish.color,
          root,
          signal: controller.signal,
          retry: false,
          wheels: true,
        });
        let work: () => Photo | Promise<Photo | undefined>;
        if ('uri' in loaded) {
          const { source, ...saved } = loaded;
          if (!source) return saved;
          work = () => addWheels(saved, source);
        } else {
          work = () => mainPhoto(finish, loaded.png, { opening: false, wheels: true, uri, wanted });
        }
        start();
        // Finding wheels takes the JS thread, so the screen is drawn first.
        await new Promise((drawn) => setTimeout(drawn, 60));
        // Awaited here, so that who asks during the painting still gets this one.
        return !wanted || wanted() ? await work() : undefined;
      } finally {
        clearTimeout(timeout);
        preparing.delete(key);
      }
    })();
    job = { ready, working };
    preparing.set(key, job);
  }
  if (onWork) void job.working.then(onWork);
  return job.ready;
}
