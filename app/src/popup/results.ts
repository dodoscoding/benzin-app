// Which popup belongs to which result. Screens only say what happened.
import { t } from '../i18n';
import type { Entry } from '../screens/entries';
import { showPopup, type PopupButton } from './popup';

const success = (title: string) => showPopup({ kind: 'success', title });

export function entrySaved(entry: Entry): void {
  success(
    'litres' in entry
      ? t('Yakıt kaydedildi')
      : 'km' in entry
        ? t('Kilometre kaydedildi')
        : t('Yakıt seviyesi kaydedildi'),
  );
}

export const levelSaved = () => success(t('Yakıt seviyesi kaydedildi'));

const error = (title: string, detail?: string, button?: PopupButton) =>
  showPopup({ kind: 'error', title, detail, button });

/** Storage failed. The form keeps what was typed. */
export const notSaved = (retry?: PopupButton) =>
  error(t('Kaydedilemedi'), t('Yazdıkların formda duruyor.'), retry);
