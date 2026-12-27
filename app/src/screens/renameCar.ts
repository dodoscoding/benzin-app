import { fleet } from '../db/fleet';
import { readHistory, saveCar } from '../db/history';
import { carChanged, nameEmpty, nameNotSaved, nameSaved } from '../popup/results';
import { retryButton } from '../popup/retry';

/** Saves the name typed for the car that was on screen when it was asked for. */
export function renameCar(id: number, value?: string): void {
  if (id !== fleet().active) return void carChanged();
  if (!value?.trim()) return void nameEmpty();
  try {
    const current = readHistory()!.car;
    if (!saveCar({ ...current, name: value.trim() }, true)) return void nameSaved();
  } catch (e) {
    console.error('Name not saved', e);
  }
  nameNotSaved(
    retryButton(
      () => () => renameCar(id, value),
      () => fleet().active,
    ),
  );
}
