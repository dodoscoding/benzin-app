import { Alert } from 'react-native';
import { File } from 'expo-file-system';
import { shareFile } from '../export/exportFile';
import { t } from '../i18n';
import {
  carNotRead,
  carReceived,
  invitationRefused,
  notShared,
  sharingFailed,
  startedAgain,
} from '../popup/results';
import { readCarFile, type CarFile, type Invitation } from './carFile';
import { sharingConfig } from './config';
import { carFile, findCar, mergeCar } from './merge';
import { shareOf } from './shares';
import { accept, invite } from './sync';

/** No personal data in the name: the other side sees it. */
const FILE_NAME = 'fuellog-araba.json';
/** Years of driving stay far below this. */
const MOST_BYTES = 50_000_000;

/**
 * Says what the other person will see, then opens the share sheet with this one car. Where cars sync,
 * the driver names the person first and the file is their invitation.
 */
export function askToShareCar(carId: number, name: string) {
  const cancel = { text: t('Vazgeç'), style: 'cancel' } as const;
  const send = (invitation?: Invitation) =>
    shareFile(FILE_NAME, () => {
      const file = carFile(carId);
      return file && { ...file, ...(invitation && { invitation }) };
    }).catch((e) => {
      console.error('Car not shared', e);
      notShared();
    });
  if (!sharingConfig()) {
    Alert.alert(
      t('{car} paylaşılsın mı?', { car: name }),
      t(
        'Dosyayı alan kişi bu arabanın yakıtını, km’sini ve yolculuklarının saatini ve mesafesini görür. Rotalar ve kayıtlı yerler eklenmez. Dosyayı yalnızca arabayı kullanan kişiye gönder.',
      ),
      [
        cancel,
        {
          text: t('Paylaş'),
          onPress: () => {
            startedAgain();
            void send();
          },
        },
      ],
    );
    return;
  }
  Alert.prompt(
    t('{car} kiminle paylaşılsın?', { car: name }),
    t(
      'Adını yaz, yalnızca sende görünür. O kişi bu arabanın yakıtını, km’sini ve yolculuklarının saatini ve mesafesini görür, rotaları ve kayıtlı yerleri görmez. Davet bir kişilik ve 7 gün geçerlidir.',
    ),
    [
      cancel,
      {
        text: t('Davet et'),
        onPress: (person?: string) => {
          startedAgain();
          invite(carId, person?.trim() || t('İsimsiz'))
            .then(send)
            .catch((e) => {
              console.error('Not invited', e);
              sharingFailed();
            });
        },
      },
    ],
  );
}

/**
 * Lets the driver pick the file of a car and asks before anything is saved. `onAdded` gets the car
 * once its entries are here.
 */
export async function receiveCar(onAdded: (carId: number) => void): Promise<void> {
  startedAgain();
  try {
    const picked = await File.pickFileAsync({ mimeTypes: 'application/json' });
    if (picked.canceled) return;
    const file =
      picked.result.size > MOST_BYTES ? null : readCarFile(await picked.result.text(), Date.now());
    if (!file || file === 'newer') return carNotRead(file === 'newer');
    ask(file, onAdded);
  } catch (e) {
    console.error('Shared car not read', e);
    carNotRead(false);
  }
}

function ask(file: CarFile, onAdded: (carId: number) => void) {
  const { same, alike } = findCar(file);
  const save = (into?: number) => () => {
    try {
      const result = mergeCar(file, into, Date.now());
      if (!result) return carNotRead(false);
      carReceived(into === undefined, result.added);
      onAdded(result.carId);
      if (file.invitation)
        accept(result.carId, file.invitation)
          .then(() => {
            if (shareOf(result.carId)?.ended) invitationRefused();
          })
          .catch((e) => {
            console.error('Invitation not accepted', e);
            sharingFailed();
          });
    } catch (e) {
      console.error('Shared car not saved', e);
      carNotRead(false);
    }
  };
  const cancel = { text: t('Vazgeç'), style: 'cancel' } as const;
  const contents = t('Dosyada {trips} yolculuk ve {fillUps} yakıt kaydı var.', {
    trips: file.trips.length,
    fillUps: file.fillUps.length,
  });
  if (same)
    Alert.alert(t('{car} güncellensin mi?', { car: same.name }), contents, [
      cancel,
      { text: t('Güncelle'), onPress: save(same.id) },
    ]);
  else if (alike)
    Alert.alert(
      t('Bu, garajındaki {car} mı?', { car: alike.name }),
      contents + ' ' + t('Aynı Bluetooth’a bağlanıyor. Aynı arabaysa kayıtlar birleşir.'),
      [
        { text: t('Aynı araba, birleştir'), onPress: save(alike.id) },
        { text: t('Ayrı araç olarak ekle'), onPress: save() },
        cancel,
      ],
    );
  else
    Alert.alert(t('{car} eklensin mi?', { car: file.car.name }), contents, [
      cancel,
      { text: t('Ekle'), onPress: save() },
    ]);
}
