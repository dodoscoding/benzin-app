import { t } from '../i18n';
import { showPopup, type PopupButton } from './popup';

/** Saves what a form holds now. False says that what failed is no longer open in it. */
export type Save = () => void | false;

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
