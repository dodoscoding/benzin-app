import { useState, useSyncExternalStore } from 'react';
import { Alert, FlatList, Pressable, SafeAreaView, Text, View } from 'react-native';
import {
  readHistory,
  subscribe,
  fillUps,
  levelReadings,
  odometerReadings,
} from '../db/history';
import { askingToDelete } from '../haptics';
import { date, clock, number } from './trips';
import { EntrySheet } from './EntrySheet';
import { useColors } from './colors';
import { levelName } from './level';
import { records, type RecordFilter, type RecordItem } from './records';
import { locale, t } from '../i18n';

export function RecordsScreen({ back }: { back: () => void }) {
  const c = useColors();
  const history = useSyncExternalStore(subscribe, readHistory);
  const [filter, setFilter] = useState<RecordFilter>('all');
  const [edit, setEdit] = useState<RecordItem>();
  if (!history) return null;
  function remove(item: RecordItem) {
    askingToDelete();
    Alert.alert(
      t('Kaydı sil?'),
      t('{when} tarihli kayıt silinecek. Tahminler yeniden hesaplanacak. Bu işlem geri alınamaz.', {
        when: date(item.time) + ' · ' + clock(item.time),
      }),
      [
        { text: t('Vazgeç'), style: 'cancel' },
        {
          text: t('Sil'),
          style: 'destructive',
          onPress: () => {
            try {
              tableOf(item).remove(item.id);
            } catch {
              Alert.alert(t('Kayıt silinemedi'), t('Tekrar dene.'));
            }
          },
        },
      ],
    );
  }
  const tableOf = (item: RecordItem) =>
    'litres' in item ? fillUps : 'level' in item ? levelReadings : odometerReadings;
  const link = (label: string, action: () => void, color = c.accent) => (
    <Pressable
      accessibilityRole="button"
      onPress={action}
      style={{ minHeight: 44, justifyContent: 'center' }}
    >
      <Text style={{ color, fontSize: 16, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} onAccessibilityEscape={back}>
      <View style={{ paddingHorizontal: 22, gap: 12, flex: 1 }}>
        {link('‹  ' + t('Ana ekran'), back)}
        <Text accessibilityRole="header" style={{ color: c.text, fontSize: 26, fontWeight: '700' }}>
          {t('Kayıt geçmişi')}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {(
            [
              ['all', t('Tümü')],
              ['fill', t('Yakıt')],
              ['reading', t('Kilometre')],
              ['level', t('Seviye')],
            ] as const
          ).map(([key, label]) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityState={{ selected: filter === key }}
              onPress={() => setFilter(key)}
              style={{
                // By their words, so that four fit beside each other on a narrow phone.
                flexGrow: 1,
                paddingHorizontal: 8,
                alignItems: 'center',
                justifyContent: 'center',
                minHeight: 44,
                borderRadius: 22,
                backgroundColor: filter === key ? c.accent : c.panel,
              }}
            >
              <Text style={{ color: filter === key ? c.onAccent : c.text }}>{label}</Text>
            </Pressable>
          ))}
        </View>
        <FlatList
          data={records(history, filter)}
          keyExtractor={(item) =>
            ('litres' in item ? 'f' : 'level' in item ? 'l' : 'r') + item.id
          }
          ListEmptyComponent={
            <Text style={{ color: c.muted, marginTop: 22 }}>
              {t('Henüz kayıt yok. Ana ekrandan yakıt veya kilometre ekleyebilirsin.')}
            </Text>
          }
          renderItem={({ item }) => (
            <View
              style={{
                backgroundColor: c.panel,
                borderRadius: 18,
                paddingHorizontal: 16,
                paddingTop: 14,
                paddingBottom: 4,
                marginBottom: 10,
                gap: 5,
              }}
            >
              <Text style={{ color: c.muted }}>
                {date(item.time)} · {clock(item.time)}
              </Text>
              <Text style={{ color: c.text, fontSize: 18, fontWeight: '600' }}>
                {'litres' in item
                  ? item.litres.toLocaleString(locale(), { maximumFractionDigits: 6 }) +
                    ' L · ' +
                    (item.full ? t('Dolu depo') : t('Kısmi alım'))
                  : 'level' in item
                    ? t('Seviye') + ' · ' + levelName(item.level)
                    : number(item.km) + ' km'}
              </Text>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                {link(t('Düzenle'), () => setEdit(item))}
                {link(t('Sil'), () => remove(item), c.amber)}
              </View>
            </View>
          )}
        />
      </View>
      {edit && (
        <EntrySheet
          kind={'litres' in edit ? 'fill' : 'level' in edit ? 'level' : 'reading'}
          initialValue={'litres' in edit ? edit.litres : 'level' in edit ? edit.level : edit.km}
          time={edit.time}
          full={'litres' in edit ? edit.full : undefined}
          capacity={history.car.tankLitres}
          history={history.odometerReadings.filter((row) => !('km' in edit) || row.id !== edit.id)}
          close={() => setEdit(undefined)}
          save={(record) =>
            'litres' in record
              ? fillUps.change(edit.id, record)
              : 'level' in record
                ? levelReadings.change(edit.id, record)
                : odometerReadings.change(edit.id, record)
          }
        />
      )}
    </SafeAreaView>
  );
}
