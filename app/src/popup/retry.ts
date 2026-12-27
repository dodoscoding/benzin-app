import { t } from '../i18n';
import { type PopupButton } from './popup';
import { carChanged, notSaved } from './results';

/**
 * Saves what a form holds now; `what` names what failed, where one component holds several forms.
 * False says that it is no longer open.
 */
export type Save<What = void> = (what: What) => void | false;

const gone = () => notSaved(undefined, t('Form kapandı. Yeniden açıp kaydet.'));

/** Nothing when the database can't say: it must not take down the catch block that asks. */
function carOrNone(activeCar: () => number): number | undefined {
  try {
    return activeCar();
  } catch (e) {
    console.error('Active car not read', e);
  }
}

/**
 * "Tekrar dene" for a failed save. `latest` is asked at the time of the tap, as the driver may have
 * corrected a value meanwhile, or left the form. Nothing is saved for another car than it failed for.
 * Without a button when that car can't be read, which leaves the error its "Tamam".
 */
export function retryButton(
  latest: () => Save | undefined,
  activeCar: () => number,
): PopupButton | undefined {
  const car = carOrNone(activeCar);
  if (car === undefined) return;
  return {
    label: t('Tekrar dene'),
    onPress: () => {
      const save = latest();
      if (!save) return void gone();
      const now = carOrNone(activeCar);
      if (now === undefined) return void notSaved();
      if (now !== car) return void carChanged();
      if (save() === false) gone();
    },
  };
}

/** Where a form keeps its save as it is now, so that "Tekrar dene" never runs an old one. */
export function retrySlot<What = void>(activeCar: () => number) {
  let latest: Save<What> | undefined;
  return {
    /** Returns a function that takes it out again. */
    keep(save: Save<What>) {
      latest = save;
      return () => void (latest = undefined);
    },
    button: (what: What) =>
      retryButton(() => {
        const save = latest;
        return save && (() => save(what));
      }, activeCar),
  };
}
