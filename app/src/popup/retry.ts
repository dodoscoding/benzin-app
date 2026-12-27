import { t } from '../i18n';
import { showPopup, type PopupButton } from './popup';

/**
 * Saves what a form holds now; `what` names what failed, where one component holds several forms.
 * False says that it is no longer open.
 */
export type Save<What = void> = (what: What) => void | false;

const lost = (detail: string) =>
  showPopup({ kind: 'error', title: t('Kaydedilemedi'), detail });
const gone = () => lost(t('Form kapandı. Yeniden açıp kaydet.'));

/**
 * "Tekrar dene" for a failed save. `latest` is asked at the time of the tap, as the driver may have
 * corrected a value meanwhile, or left the form. Nothing is saved for another car than it failed for.
 */
export function retryButton(latest: () => Save | undefined, activeCar: () => number): PopupButton {
  const car = activeCar();
  return {
    label: t('Tekrar dene'),
    onPress: () => {
      const save = latest();
      if (!save) return void gone();
      if (activeCar() !== car) return void lost(t('Aktif araç değişti. Lütfen tekrar dene.'));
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
