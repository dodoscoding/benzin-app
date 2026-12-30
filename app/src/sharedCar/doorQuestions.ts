import { Alert, AppState } from 'react-native';
import { cars, fleet } from '../db/fleet';
import { t } from '../i18n';
import { askWithdrawn, invitationRefused, joinedCar, notAllowed, sharingFailed } from '../popup/results';
import { sharingConfig } from './config';
import {
  ask,
  askCode,
  MOST_NAME,
  setQuestionListener,
  stayQuietAt,
  stopAsking,
  type Question,
  Withdrawn,
} from './doors';
import { dropShare, shareOf } from './shares';
import { allow, join, refuse, tell } from './sync';

/** One at a time. The others come again with a later check. */
let open = false;
export const isAsking = () => open;
const done = (work?: Promise<unknown>) =>
  void Promise.resolve(work)
    .catch((e) => {
      if (e instanceof Withdrawn) return askWithdrawn();
      console.error('Question not answered', e);
      sharingFailed();
    })
    .finally(() => {
      open = false;
      tell();
    });

const nameOf = (carId: number) => cars().find((car) => car.id === carId)?.name;

/** `ended` is a car whose sharing is over, which starts anew with the question. */
export function askForCar(tag: string, ended?: number) {
  const cloud = sharingConfig();
  if (!cloud) return;
  open = true;
  Alert.prompt(
    t('Bu arabayı kullanan biri daha var'),
    t(
      'Kayıtlarınız birleşsin diye ondan izin iste. Adını yaz, o kişi görecek. İzin verirse yakıt, km ve yolculuklar iki telefonda eşitlenir.',
    ),
    [
      {
        text: t('Şimdi değil'),
        style: 'cancel',
        onPress: () => {
          if (ended === undefined) stayQuietAt(tag);
          done();
        },
      },
      {
        text: t('İzin iste'),
        onPress: (name?: string) =>
          done(
            ask(cloud, tag, name?.trim().slice(0, MOST_NAME) || t('İsimsiz')).then(() =>
              ended === undefined ? undefined : dropShare(ended),
            ),
          ),
      },
    ],
  );
}

async function show(question: Question) {
  const cloud = sharingConfig();
  const car = nameOf(question.carId);
  // Nobody should read and tap while driving.
  const away = AppState.currentState !== 'active' || fleet().riding !== null;
  if (open || away || !cloud || !car) return;
  if (question.kind === 'found') return askForCar(question.tag);
  open = true;
  if (question.kind === 'refused') {
    notAllowed();
    return done(stopAsking(cloud, question.tag));
  }
  if (question.kind === 'allowed')
    return Alert.alert(
      t('{car} için izin verildi', { car: question.car }),
      t(
        'Bu telefondaki {car} ile kayıtları birleşsin mi? O kişi de senin yakıtını, km’ni ve yolculuklarının saatini ve mesafesini görür, rotalarını ve kayıtlı yerlerini görmez.',
        { car },
      ),
      [
        {
          text: t('Vazgeç'),
          style: 'cancel',
          onPress: () => done(stopAsking(cloud, question.tag)),
        },
        {
          text: t('Birleştir'),
          onPress: () =>
            done(
              join(question).then(() =>
                shareOf(question.carId)?.ended ? invitationRefused() : joinedCar(),
              ),
            ),
        },
      ],
    );
  const code = await askCode(question.key);
  Alert.alert(
    t('{name} de {car} kullanıyor. İzin ver?', { name: question.name, car }),
    t(
      'Bu arabanın yakıtını, km’sini ve yolculuklarının saatini ve mesafesini görür, rotaları ve kayıtlı yerleri görmez. Onun telefonunda {code} yazmalı. Tanımıyorsan izin verme.',
      { code },
    ),
    [
      { text: t('İzin verme'), style: 'cancel', onPress: () => done(refuse(question)) },
      { text: t('İzin ver'), onPress: () => done(allow(question)) },
    ],
  );
}

/** Call once. */
export function startDoorQuestions() {
  setQuestionListener((question) => {
    show(question).catch((e) => {
      open = false;
      console.error('Question not shown', e);
    });
  });
}
