import { Alert } from 'react-native';
import { askingToDelete } from '../haptics';
import { entryDeleted, entryNotDeleted } from '../popup/results';
import { clock, date } from './trips';
import { t } from '../i18n';

/** Asks before it deletes one saved entry, as that can't be undone. */
export function askToDelete(time: number, remove: () => void) {
  askingToDelete();
  Alert.alert(
    t('Kaydı sil?'),
    t('{when} tarihli kayıt silinecek. Tahminler yeniden hesaplanacak. Bu işlem geri alınamaz.', {
      when: date(time) + ' · ' + clock(time),
    }),
    [
      { text: t('Vazgeç'), style: 'cancel' },
      {
        text: t('Sil'),
        style: 'destructive',
        onPress: () => {
          try {
            remove();
          } catch (e) {
            console.error('Entry not deleted', e);
            return void entryNotDeleted();
          }
          entryDeleted();
        },
      },
    ],
  );
}
