import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useState } from 'react';
import { Alert, Linking, Pressable, Text, View } from 'react-native';
import { useColors } from '../screens/colors';
import { date } from '../screens/trips';
import { useLocalDay } from '../screens/useLocalDay';
import {
  daysLeft,
  DEFAULT_LEAD,
  fromDay,
  KIND_NAMES,
  KINDS,
  LEADS,
  leftText,
  toDay,
  type DueDate,
  type Kind,
} from './due';
import { allowReminders } from './reminders';
import { deleteDueDate, dueDates, saveDueDate } from './store';

/** The last days of one car's papers. Its screen redraws after every change to the history. */
export function DueDates({ carId }: { carId: number }) {
  const c = useColors();
  const now = useLocalDay();
  const [draft, setDraft] = useState<DueDate>();
  const saved = dueDates().filter((due) => due.carId === carId);

  const button = (label: string, onPress: () => void, color = c.accent) => (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 44,
        justifyContent: 'center',
        opacity: pressed ? 0.55 : 1,
      })}
    >
      <Text style={{ color, fontSize: 15, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );

  function change(action: () => void) {
    try {
      action();
    } catch (error) {
      console.error('Due date not changed', error);
      Alert.alert('Kaydedilemedi', 'Tekrar dene.');
      return false;
    }
    setDraft(undefined);
    return true;
  }

  function save(due: DueDate) {
    if (!change(() => saveDueDate(due))) return;
    allowReminders()
      .then((allowed) => {
        if (allowed) return;
        Alert.alert(
          'Tarih kaydedildi, bildirimler kapalı',
          'Hatırlatma gelmesi için iPhone Ayarları’ndan bildirimlere izin ver.',
          [
            { text: 'Şimdi değil', style: 'cancel' },
            { text: 'Ayarları aç', onPress: () => void Linking.openSettings().catch(() => {}) },
          ],
        );
      })
      .catch((error) => console.error('Reminders not allowed', error));
  }

  function open(kind: Kind) {
    setDraft(
      saved.find((due) => due.kind === kind) ?? {
        carId,
        kind,
        day: toDay(new Date(now)),
        daysBefore: DEFAULT_LEAD,
      },
    );
  }

  return (
    <View>
      {KINDS.map((kind) => {
        const due = saved.find((d) => d.kind === kind);
        if (draft?.kind !== kind) {
          if (!due)
            return <View key={kind}>{button(`+ ${KIND_NAMES[kind]} tarihi ekle`, () => open(kind))}</View>;
          const left = daysLeft(due.day, now);
          return (
            <Pressable
              key={kind}
              accessibilityRole="button"
              accessibilityHint="Tarihi değiştirir"
              onPress={() => open(kind)}
              style={{ minHeight: 44, justifyContent: 'center' }}
            >
              <Text style={{ color: c.text, fontSize: 15, fontWeight: '600' }}>
                {KIND_NAMES[kind]} · {date(fromDay(due.day).getTime())}  ›
              </Text>
              <Text style={{ color: left <= due.daysBefore ? c.amber : c.muted, fontSize: 14 }}>
                {leftText(left)}
              </Text>
            </Pressable>
          );
        }
        return (
          <View key={kind} style={{ gap: 8, paddingVertical: 8 }}>
            <Text style={{ color: c.text, fontSize: 15, fontWeight: '600' }}>
              {KIND_NAMES[kind]} son günü
            </Text>
            <DateTimePicker
              value={fromDay(draft.day)}
              mode="date"
              display="compact"
              locale="tr_TR"
              accentColor={c.accent}
              onValueChange={(_, picked) => setDraft({ ...draft, day: toDay(picked) })}
              style={{ height: 44, alignSelf: 'stretch' }}
            />
            <Text style={{ color: c.muted, fontSize: 14 }}>
              İlk hatırlatma kaç gün önce gelsin? Bir gün önce ve son gün de hatırlatılır.
            </Text>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              {LEADS.map((days) => {
                const selected = draft.daysBefore === days;
                return (
                  <Pressable
                    key={days}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setDraft({ ...draft, daysBefore: days })}
                    style={{
                      minHeight: 44,
                      paddingHorizontal: 14,
                      justifyContent: 'center',
                      borderRadius: 12,
                      borderWidth: 1,
                      borderColor: selected ? c.accent : c.line,
                      backgroundColor: selected ? c.accent : undefined,
                    }}
                  >
                    <Text style={{ color: selected ? c.onAccent : c.text, fontWeight: '600' }}>
                      {days} gün
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={{ flexDirection: 'row', gap: 22 }}>
              {button('Kaydet', () => save(draft))}
              {button('Vazgeç', () => setDraft(undefined), c.muted)}
              {due && button('Sil', () => change(() => deleteDueDate(carId, kind)), '#dc4747')}
            </View>
          </View>
        );
      })}
    </View>
  );
}
