import { Alert } from 'react-native';
import { cars, removeCar } from '../db/fleet';
import { stopTracking } from '../tracking/tracker';
import { t } from '../i18n';

/** Asks before it takes a car out of the garage. Without a car left, tracking stops too. */
export function askToRemoveCar(id: number, name: string, onRemoved: (anyLeft: boolean) => void) {
  const last = cars().length === 1;
  Alert.alert(
    t('{name} kaldırılsın mı?', { name }),
    t(
      'Araç listeden ve widget’lardan çıkar, eşleştirmeleri silinir. Yakıt ve sürüş geçmişin saklanır. Aracı daha sonra Araçlarım’dan geri getirebilirsin.',
    ) + (last ? ' ' + t('Bu son aracın: takip durur ve araç ekleme ekranı açılır.') : ''),
    [
      { text: t('Vazgeç'), style: 'cancel' },
      {
        text: t('Aracı kaldır'),
        style: 'destructive',
        onPress: () => {
          try {
            if (!removeCar(id)) {
              Alert.alert(
                t('Araç şimdi kaldırılamaz'),
                t('Bu araçla bir yolculuk sürüyor. Yolculuk bitince tekrar dene.'),
              );
              return;
            }
          } catch {
            Alert.alert(t('Araç kaldırılamadı. Tekrar dene.'));
            return;
          }
          const anyLeft = cars().length > 0;
          if (!anyLeft)
            void stopTracking().catch(() =>
              Alert.alert(t('Takip durdurulamadı. Ayarlardan kontrol et.')),
            );
          onRemoved(anyLeft);
        },
      },
    ],
  );
}
