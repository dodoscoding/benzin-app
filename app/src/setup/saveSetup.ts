// What "Aracımı kaydet" does with the answers, apart from what the screen then says.
import type { addCar, saveCarAndLevel } from '../db/history';
import type { SavedCar } from '../db/rules';
import type { Finish } from '../garage/garage';

export type SaveStorage = {
  activeCar: () => number;
  addCar: typeof addCar;
  saveCarAndLevel: typeof saveCarAndLevel;
  saveFinish: (finish?: Finish) => void;
  storePhoto: (finish: Finish) => void;
};

/** Storage errors before the car is saved are thrown on. */
export function saveSetup(
  storage: SaveStorage,
  {
    adding,
    owner,
    car,
    level,
    finish,
    confirmed,
  }: {
    adding: boolean;
    /** The car that was active when setup began. */
    owner: number;
    car: SavedCar;
    level: number | null;
    finish?: Finish;
    /** The driver said that unusual values are right. */
    confirmed: boolean;
  },
) {
  // A first car takes the active car's place, which must still be the one setup began with.
  if (!adding && storage.activeCar() !== owner) return 'carChanged' as const;
  const save = adding ? storage.addCar : storage.saveCarAndLevel;
  const problem = save(car, level, confirmed);
  if (problem) return problem;
  try {
    storage.saveFinish(finish);
    if (finish) storage.storePhoto(finish);
  } catch {
    return 'savedWithoutPicture' as const;
  }
  return 'saved' as const;
}
