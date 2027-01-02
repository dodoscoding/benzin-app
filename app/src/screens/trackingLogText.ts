import type { TrackingNote, TrackingStep } from '../tracking/trackingLog';
import { t, type Text } from '../i18n';
import { number } from './trips';

const TEXT: Record<Exclude<TrackingStep, 'saved'>, Text> = {
  opened: 'Uygulama açıldı',
  woken: 'iPhone uygulamayı arka planda uyandırdı',
  setupFailed: 'Takip hazırlanamadı',
  started: 'Takip başladı',
  on: 'Takip açık',
  switchedOff: 'Takip durdu',
  askedToRecord: 'Araba bağlandı, Kestirmeler kaydı başlattı',
  moving: 'Hareket algılandı, kayıt başladı',
  movingByPosition: 'Hareket konumdan anlaşıldı, kayıt başladı',
  waitingInCar: 'Araba durdu, bağlantı sürdüğü için yolculuk bitmedi',
  carUnknown: 'Araç tanınmadı, yolculuk “Belirsiz” olarak kaydedildi',
  parkedWithoutPositions: 'Durma algılandı, kaydedilmiş konum yok',
  locationError: 'iPhone konum veremedi',
  'dropped:inaccurate': 'Kaydedilmedi: konumlar yeterince kesin değildi',
  'dropped:slow': 'Kaydedilmedi: araç hızına ulaşılmadı',
  'dropped:short': 'Kaydedilmedi: yol 500 metreden kısaydı',
  'dropped:notPaired': 'Kaydedilmedi: eşleştirdiğin bir araç bağlı değildi',
  'problem:none': 'İzinler tamam',
  'problem:neverAsked': 'Konum izni henüz verilmedi',
  'problem:servicesOff': 'Konum Servisleri kapalı',
  'problem:refused': 'Konum izni kapalı',
  'problem:whileUsing': 'Konum izni “Her Zaman” değil',
  'problem:reducedAccuracy': '“Kesin Konum” kapalı',
  'problem:motionOff': '“Hareket ve Fitness” kapalı',
};

export function noteText({ step, km = 0, points }: TrackingNote): string {
  if (step === 'saved') return t('Yolculuk kaydedildi: {km} km', { km: number(km, 1) });
  // A step of another version of the app is shown as it is.
  const text = TEXT[step] ? t(TEXT[step]) : step;
  return points === undefined ? text : `${text} (${t('{n} konum', { n: points })})`;
}
