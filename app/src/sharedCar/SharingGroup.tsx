import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { sharingFailed, startedAgain } from '../popup/results';
import { useColors } from '../screens/colors';
import { Group, Row } from '../screens/rows';
import { t } from '../i18n';
import { sharingConfig } from './config';
import { askForCar } from './doorQuestions';
import { askOf, canAsk, carCode, stopAsking } from './doors';
import { askToShareCar } from './share';
import { shareOf } from './shares';
import { leave, onShareChanged, people, removePerson, tell, type Person } from './sync';

/** Who else drives the car, on its page. */
export function SharingGroup({
  carId,
  name,
  paired,
}: {
  carId: number;
  name: string;
  /** Whether a sound system is paired, by which the other phone can know the car. */
  paired: boolean;
}) {
  const c = useColors();
  const [share, setShare] = useState(() => shareOf(carId));
  const [drivers, setDrivers] = useState<Person[]>([]);
  const [door, setDoor] = useState<{ code?: string; asked?: { tag: string; code: string }; tag?: string }>({});
  useEffect(() => {
    let shown = true;
    const update = () => {
      setShare(shareOf(carId));
      people(carId)
        .then((found) => shown && setDrivers(found))
        .catch((e) => console.warn('Drivers not read', e));
      if (sharingConfig())
        Promise.all([carCode(carId), askOf(carId), canAsk(carId)])
          .then(
            ([code, asked, tag]) =>
              shown && setDoor({ code: code ?? undefined, asked: asked ?? undefined, tag: tag ?? undefined }),
          )
          .catch((e) => console.warn('Car code not read', e));
    };
    update();
    const stop = onShareChanged(update);
    return () => {
      shown = false;
      stop();
    };
  }, [carId, paired]);

  const failed = (e: unknown) => {
    console.error('Sharing not changed', e);
    sharingFailed();
  };
  const confirm = (title: string, text: string, action: string, run: () => Promise<void>) =>
    Alert.alert(title, text, [
      { text: t('Vazgeç'), style: 'cancel' },
      {
        text: action,
        style: 'destructive',
        onPress: () => {
          startedAgain();
          run().catch(failed);
        },
      },
    ]);

  const live = share && !share.ended;
  const guest = live && !share.owner;
  const note = guest
    ? t('Yakıt, km ve yolculuklar bu arabayı kullananlarla kendiliğinden eşitlenir. Rotaların sende kalır.')
    : share?.ended
      ? t('Paylaşım bitti. Kayıtlar sende duruyor ama artık eşitlenmiyor.')
      : sharingConfig()
        ? t(
            'Aynı arabayı kullanan kişi arabanın Bluetooth’unu kendi telefonunda eşleştirince burada senden izin ister. İki telefonda araba kodu farklıysa arabayı dosyayla paylaş.',
          )
        : t(
            'Bu arabayı kullanan kişi dosyayı kendi telefonunda ekler ve aynı kayıtlardan devam eder. Kayıtlar kendiliğinden eşitlenmez, güncellemek için yeniden paylaşın.',
          );
  return (
    <Group
      title={t('Başkasıyla kullan')}
      note={
        paired
          ? note
          : note + ' ' + t('Arabanın onun telefonunda da tanınması için önce Bluetooth’unu eşleştir.')
      }
    >
      {live &&
        share.owner &&
        drivers.map((person, i) => {
          const who = person.name ?? t('İsimsiz');
          return (
            <Row
              key={person.uid ?? person.code}
              first={i === 0}
              label={who}
              value={person.uid ? t('Çıkar') : t('Davet bekliyor')}
              opens={false}
              onPress={() =>
                confirm(
                  person.uid
                    ? t('{name} çıkarılsın mı?', { name: who })
                    : t('{name} için davet iptal edilsin mi?', { name: who }),
                  person.uid
                    ? t('Bundan sonraki kayıtları göremez. Şimdiye kadar aldıkları telefonunda kalır.')
                    : t('Gönderdiğin dosyayla artık eşitleme açılamaz. Dosyadaki kayıtlar okunabilir.'),
                  person.uid ? t('Çıkar') : t('Daveti iptal et'),
                  () => removePerson(carId, person),
                )
              }
            />
          );
        })}
      {!guest && (
        <Row
          first={!(live && drivers.length)}
          label={t('Arabayı paylaş')}
          opens={false}
          onPress={() => askToShareCar(carId, name)}
        />
      )}
      {!live && door.asked && (
        <Row
          label={t('İzin bekleniyor')}
          value={door.asked.code}
          opens={false}
          onPress={() =>
            confirm(
              t('İzin isteği geri alınsın mı?'),
              t('Arabayı kullanan kişi isteğini artık görmez.'),
              t('Geri al'),
              async () => {
                const cloud = sharingConfig();
                if (cloud && door.asked) await stopAsking(cloud, door.asked.tag);
                tell();
              },
            )
          }
        />
      )}
      {!live && !door.asked && door.tag && (
        <Row
          label={t('Arabayı kullanan kişiden izin iste')}
          opens={false}
          onPress={() => door.tag && askForCar(door.tag, share?.ended ? carId : undefined)}
        />
      )}
      {door.code && <Row first={guest} label={t('Araba kodu')} value={door.code} opens={false} />}
      {live && (
        <Row
          first={guest && !door.code}
          label={share.owner ? t('Paylaşımı bitir') : t('Eşitlemeden ayrıl')}
          opens={false}
          color={c.red}
          onPress={() =>
            confirm(
              share.owner ? t('Paylaşım bitsin mi?') : t('Eşitlemeden ayrılsın mı?'),
              t('Araba ve şimdiye kadarki kayıtlar bu telefonda kalır, yenileri eşitlenmez.'),
              share.owner ? t('Bitir') : t('Ayrıl'),
              () => leave(carId),
            )
          }
        />
      )}
    </Group>
  );
}
