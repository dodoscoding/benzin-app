// Which popup belongs to which result. Screens only say what happened.
import type { CarReading } from '../carLink/read';
import { saved } from '../haptics';
import type { DeletionResult } from '../deleteAllData';
import { t } from '../i18n';
import { openSettings } from './links';
import type { Entry } from '../screens/entries';
import { closeError, showPopup, type PopupButton } from './popup';

const success = (title: string) => showPopup({ kind: 'success', title });
const info = (title: string) => showPopup({ kind: 'info', title });

/**
 * The driver starts something again, which may end without a popup: an old failure must not stay.
 */
export const startedAgain = () => closeError();

export function entrySaved(entry: Entry): void {
  success(
    'litres' in entry
      ? t('Yakıt kaydedildi')
      : 'km' in entry
        ? t('Kilometre kaydedildi')
        : t('Yakıt seviyesi kaydedildi'),
  );
}

export const tripMoved = (car: string) => success(t('Yolculuk {car} aracına taşındı', { car }));
export const tripNotMoved = () => error(t('Yolculuk taşınamadı'));

export const levelSaved = () => success(t('Yakıt seviyesi kaydedildi'));

const settingsWarning = (title: string, detail: string) =>
  showPopup({
    kind: 'warning',
    title,
    detail,
    button: { label: t('Ayarları aç'), onPress: openSettings },
  });
const error = (title: string, detail?: string, button?: PopupButton) =>
  showPopup({ kind: 'error', title, detail, button });

/** Storage failed. A form keeps what was typed, which the line says unless there is none. */
export const notSaved = (retry?: PopupButton, detail = t('Yazdıkların formda duruyor.')) =>
  error(t('Kaydedilemedi'), detail, retry);

/** A car saved from its form or setup. After the first one the tutorial opens, so it is only felt. */
export function carSaved(how: 'changed' | 'added' | 'first', pictureKept: boolean): void {
  if (!pictureKept)
    showPopup({
      kind: 'warning',
      title: t('Araç kaydedildi'),
      detail: t('Görsel seçimi kaydedilemedi. Garajdan tekrar seçebilirsin.'),
    });
  else if (how === 'first') {
    closeError();
    saved();
  } else success(how === 'added' ? t('Araç eklendi') : t('Araç bilgileri kaydedildi'));
}

export const carChanged = () => notSaved(undefined, t('Aktif araç değişti. Lütfen tekrar dene.'));

export const levelNotSavedWithCar = (retry?: PopupButton) =>
  error(t('Yakıt seviyesi kaydedilemedi'), t('Araç bilgileri kaydedildi.'), retry);

export const nameSaved = () => success(t('Araç adı kaydedildi'));
export const nameEmpty = () => error(t('Araç adı boş olamaz.'));
export const nameNotSaved = (retry?: PopupButton) =>
  error(t('İsim kaydedilemedi.'), undefined, retry);

export const tyresSaved = () => success(t('Lastik basıncı kaydedildi'));
export const sensorsSaved = () => success(t('Lastik sensörleri kaydedildi'));
export const accountLinked = () => success(t('Hesap bağlandı'));

const readNotSaved = (retry?: PopupButton) =>
  notSaved(retry, t('Araçtan okunan değer kaydedilmedi.'));

/** A reading the driver asked the car account for. Returns what is left to say beside the button. */
export function carRead(
  { note, saved: what, failed, otherCar }: CarReading,
  retry?: PopupButton,
): string {
  if (otherCar) carChanged();
  else if (failed) readNotSaved(retry);
  else if (what) {
    if (what === 'fuel') levelSaved();
    else tyresSaved();
    // The popup has said as much as this.
    return note === t('Lastik basınçları alındı.') ? '' : note;
  } else {
    closeError();
    return note;
  }
  return '';
}

/**
 * The first reading of a newly linked account. The popup already says that it is linked, so what
 * came with it stays beside the button.
 */
export function linkedRead({ note, failed, otherCar }: CarReading, retry?: PopupButton): string {
  if (otherCar) carChanged();
  else if (failed) readNotSaved(retry);
  else return note;
  return '';
}

export const placeSaved = () => success(t('Yer kaydedildi'));
export const placeDeleted = () => success(t('Yer silindi'));
/** `refused` is without location access, which only the settings can give back. */
export const positionNotFound = (refused: boolean) =>
  refused
    ? settingsWarning(
        t('Konumun alınamadı'),
        t('Konum izni kapalı. Yeri haritada da seçebilirsin.'),
      )
    : error(t('Konumun alınamadı'), t('Yeri haritada seçebilir veya tekrar deneyebilirsin.'));
/** On the driver map, which can still be moved by hand. */
export const hereNotFound = () =>
  settingsWarning(t('Konumun alınamadı'), t('Konum izninin açık olduğuna bak.'));
export const reportNotSent = () =>
  error(t('İşaret gönderilemedi'), t('İnternetini kontrol edip tekrar dene.'));
export const onlyInCyprus = () => info(t('İşaretler şimdilik yalnız Kıbrıs’ta'));
export const reportTooSoon = () => info(t('Dakikada bir işaret koyabilirsin'));
export const positionRough = () =>
  showPopup({
    kind: 'info',
    title: t('Konumun kesin değil'),
    detail: t('Haritayı kaydırıp iğneyi yerine getir.'),
  });
export const placeNotDeleted = () => error(t('Yer silinemedi'), t('Tekrar dene.'));

export const entryDeleted = () => success(t('Kayıt silindi'));
export const entryNotDeleted = () => error(t('Kayıt silinemedi'), t('Tekrar dene.'));

export const carRemoved = () => success(t('Araç kaldırıldı'));
export const carInUse = () =>
  showPopup({
    kind: 'warning',
    title: t('Araç şimdi kaldırılamaz'),
    detail: t('Bu araçla bir yolculuk sürüyor. Yolculuk bitince tekrar dene.'),
  });
export const carNotRemoved = () => error(t('Araç kaldırılamadı'), t('Tekrar dene.'));
export const trackingNotStopped = () =>
  error(t('Takip durdurulamadı'), t('Ayarlardan kontrol et.'));

export function allDataDeleted(result: DeletionResult): void {
  if (result === 'deleted') success(t('Tüm veriler silindi'));
  else if (result === 'incomplete')
    error(t('Silme tamamlanmadı'), t('Bazı veriler telefonda kalmış olabilir. Tekrar dene.'));
  else error(t('Hiçbir şey silinmedi'), t('Takip durdurulamadı. Tekrar dene.'));
}

/** With notifications off the reminder won't come, so that is said instead of the success. */
export function dueDateSaved(allowed: boolean): void {
  if (allowed) return success(t('Tarih kaydedildi'));
  settingsWarning(t('Bildirimler kapalı'), t('Tarih kaydedildi ama hatırlatma gelmez.'));
}
export const dueDateDeleted = () => success(t('Tarih silindi'));
export const dueDateNotDeleted = () => error(t('Tarih silinemedi'), t('Tekrar dene.'));

export function notificationsChecked(granted: boolean): void {
  if (granted) return info(t('Bildirim izni açık'));
  settingsWarning(
    t('Bildirim izni kapalı'),
    t('iPhone Ayarları → Bildirimler bölümünden kilit ekranı bildirimlerini açabilirsin.'),
  );
}

export const nothingToShare = () => info(t('Paylaşılacak veri yok'));
export const notShared = () => error(t('Veriler paylaşılamadı'), t('Tekrar dene.'));

/** A car that came from another phone. `added` counts the entries that weren't here yet. */
export function carReceived(isNew: boolean, added: number): void {
  if (isNew) success(t('Araç eklendi'));
  else if (added) success(t('{n} yeni kayıt eklendi', { n: added }));
  else info(t('Araç güncel'));
}
export const carNotRead = (newer: boolean) =>
  newer
    ? error(t('Dosya okunamadı'), t('Dosya daha yeni bir sürümden. Uygulamayı güncelle.'))
    : error(t('Dosya okunamadı'), t('FueLLog’da “Arabayı paylaş” ile gönderilen dosyayı seç.'));
export const sharingFailed = () =>
  error(t('Paylaşım değiştirilemedi'), t('İnternetini kontrol edip tekrar dene.'));
export const invitationRefused = () =>
  showPopup({
    kind: 'warning',
    title: t('Davet artık geçerli değil'),
    detail: t('Araba eklendi ama eşitlenmiyor. Sahibinden yeni bir davet iste.'),
  });
export const askWithdrawn = () =>
  info(t('Bu istek artık geçerli değil. Yeniden isterse sorarız.'));
export const joinedCar = () => success(t('Kayıtlar artık eşitleniyor'));
export const notAllowed = () => info(t('Arabayı kullanan kişi izin vermedi'));
export const trackingNotSwitched = () =>
  error(t('Takip değiştirilemedi'), t('Konum izinlerini kontrol edip tekrar dene.'));
export const weatherAnswerNotKept = (retry?: PopupButton) =>
  notSaved(retry, t('Cevabın kaydedilmedi.'));
export const connectionChanged = () =>
  error(t('Bağlantı değişti'), t('Araç ses sistemine bağlanıp tekrar dene.'));
