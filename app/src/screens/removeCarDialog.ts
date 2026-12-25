import { Alert } from 'react-native';
import { cars, removeCar } from '../db/fleet';
import { stopTracking } from '../tracking/tracker';

/** Asks before it takes a car out of the garage. Without a car left, tracking stops too. */
export function askToRemoveCar(id: number, name: string, onRemoved: (anyLeft: boolean) => void) {
  const last = cars().length === 1;
  Alert.alert(
    name + ' kaldırılsın mı?',
    'Araç listeden ve widget’lardan çıkar, eşleştirmeleri silinir. Yakıt ve sürüş geçmişin saklanır. Aracı daha sonra Araçlarım’dan geri getirebilirsin.' +
      (last ? ' Bu son aracın: takip durur ve araç ekleme ekranı açılır.' : ''),
    [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Aracı kaldır',
        style: 'destructive',
        onPress: () => {
          try {
            if (!removeCar(id)) {
              Alert.alert(
                'Araç şimdi kaldırılamaz',
                'Bu araçla bir yolculuk sürüyor. Yolculuk bitince tekrar dene.',
              );
              return;
            }
          } catch {
            Alert.alert('Araç kaldırılamadı. Tekrar dene.');
            return;
          }
          const anyLeft = cars().length > 0;
          if (!anyLeft)
            void stopTracking().catch(() =>
              Alert.alert('Takip durdurulamadı. Ayarlardan kontrol et.'),
            );
          onRemoved(anyLeft);
        },
      },
    ],
  );
}
