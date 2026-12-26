import storage from 'expo-sqlite/kv-store';
import { usualStance, type Stance } from '../screens/stance';
import { paint, readStance, type Finish } from './garage';

// Keep just the last main-screen photo. Bump when paint or wheel detection changes.
const key = 'garage.v1.rendered';
type Photo = { uri: string; stance: Stance };

function validStance(stance?: Stance) {
  return (
    stance &&
    [stance.left, stance.near, stance.right].every(
      (point) => Number.isFinite(point?.x) && Number.isFinite(point?.y),
    )
  );
}

export function mainPhoto(
  { id, color }: Finish,
  source: string,
  { opening, retry }: { opening: boolean; retry?: boolean },
): Photo | undefined {
  if (!retry) {
    try {
      const saved = JSON.parse(storage.getItemSync(key) ?? 'null');
      if (
        saved?.id === id &&
        saved.color === color &&
        saved.uri?.startsWith('data:image/png;base64,iVBORw0KGgo') &&
        validStance(saved.stance)
      )
        return { uri: saved.uri, stance: saved.stance };
    } catch {
      // A damaged or unavailable cache is a miss.
    }
  }

  // PNG decoding and painting share the opening's JS frame clock.
  if (opening) return;
  const photo = {
    uri: 'data:image/png;base64,' + paint(source, color),
    stance: readStance(source) ?? usualStance,
  };
  try {
    storage.setItemSync(key, JSON.stringify({ id, color, ...photo }));
  } catch {
    // The picture can still be shown for this launch.
  }
  return photo;
}
