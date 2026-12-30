import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { dueDateDeleted, dueDateNotDeleted, dueDateSaved, notSaved } from '../popup/results';
import { useRetry } from '../popup/useRetry';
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
import { locale, t } from '../i18n';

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

  const retrying = useRetry<Kind>();

  function save(due: DueDate) {
    try {
      saveDueDate(due);
    } catch (error) {
      console.error('Due date not saved', error);
      return void notSaved(retrying.button(due.kind));
    }
    setDraft(undefined);
    // Said once it is known whether the reminder can come.
    void allowReminders()
      .catch((error) => {
        console.error('Reminders not allowed', error);
        return true;
      })
      .then(dueDateSaved);
  }
  useEffect(() => retrying.keep((kind) => (draft?.kind === kind ? save(draft) : false)));

  function remove(kind: Kind) {
    try {
      deleteDueDate(carId, kind);
    } catch (error) {
      console.error('Due date not deleted', error);
      return void dueDateNotDeleted();
    }
    setDraft(undefined);
    dueDateDeleted();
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
            return (
              <View key={kind}>
                {button(t('+ {kind} tarihi ekle', { kind: t(KIND_NAMES[kind]) }), () => open(kind))}
              </View>
            );
          const left = daysLeft(due.day, now);
          return (
            <Pressable
              key={kind}
              accessibilityRole="button"
              accessibilityHint={t('Tarihi değiştirir')}
              onPress={() => open(kind)}
              style={{ minHeight: 44, justifyContent: 'center' }}
            >
              <Text style={{ color: c.text, fontSize: 15, fontWeight: '600' }}>
                {t(KIND_NAMES[kind])} · {date(fromDay(due.day).getTime())} ›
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
              {t('{kind} son günü', { kind: t(KIND_NAMES[kind]) })}
            </Text>
            <DateTimePicker
              value={fromDay(draft.day)}
              mode="date"
              display="compact"
              locale={locale()}
              accentColor={c.accent}
              onValueChange={(_, picked) => setDraft({ ...draft, day: toDay(picked) })}
              style={{ height: 44, alignSelf: 'stretch' }}
            />
            <Text style={{ color: c.muted, fontSize: 14 }}>
              {t('İlk hatırlatma kaç gün önce gelsin? Bir gün önce ve son gün de hatırlatılır.')}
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
                      {t('{n} gün', { n: days })}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View style={{ flexDirection: 'row', gap: 22 }}>
              {button(t('Kaydet'), () => save(draft))}
              {button(t('Vazgeç'), () => setDraft(undefined), c.muted)}
              {due && button(t('Sil'), () => remove(kind), '#dc4747')}
            </View>
          </View>
        );
      })}
    </View>
  );
}
