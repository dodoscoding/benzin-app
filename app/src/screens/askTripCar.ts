import { Alert } from 'react-native';
import { assignTrip, cars } from '../db/fleet';
import { tripMoved, tripNotMoved } from '../popup/results';
import { t } from '../i18n';

/** Asks which car a trip was driven in, and gives it to that one. `current` is the car it counts for. */
export function askTripCar(trip: number, current: number) {
  Alert.alert(
    t('Hangi araçla gittin?'),
    t('Yolculuk seçtiğin araca taşınır. İki aracın yakıt tahmini yeniden hesaplanır.'),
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
