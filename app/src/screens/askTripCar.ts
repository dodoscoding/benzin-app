import { Alert } from 'react-native';
import { assignTrip, carOfTrip, cars } from '../db/fleet';
import { tripMoved, tripNotMoved } from '../popup/results';
import { t } from '../i18n';

/** Asks which car a trip was driven in, and gives it to that one. Offers every car but its own. */
export function askTripCar(trip: number) {
  const current = carOfTrip(trip);
  Alert.alert(
    t('Hangi araçla gittin?'),
    current === 0
      ? t('Yolculuk seçtiğin araca yazılır ve yakıt tahmini yeniden hesaplanır.')
      : t('Yolculuk seçtiğin araca taşınır. İki aracın yakıt tahmini yeniden hesaplanır.'),
    [
      ...cars()
        .filter(({ id }) => id !== current)
        .map(({ id, name }) => ({
          text: name,
          onPress: () => {
            try {
              assignTrip(trip, id);
            } catch (e) {
              console.error('Trip not moved', e);
              return void tripNotMoved();
            }
            tripMoved(name);
          },
        })),
      { text: t('Vazgeç'), style: 'cancel' as const },
    ],
  );
}
