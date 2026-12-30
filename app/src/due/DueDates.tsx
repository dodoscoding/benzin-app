import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { cars } from '../db/fleet';
import { dueDateDeleted, dueDateNotDeleted, dueDateSaved, notSaved } from '../popup/results';
import { useRetry } from '../popup/useRetry';
import { toneColors, useColors } from '../screens/colors';
import { Icon } from '../screens/MainScreen';
import { date } from '../screens/trips';
import { useLocalDay } from '../screens/useLocalDay';
import {
  daysLeft,
  DEFAULT_LEAD,
  fromDay,
  KIND_NAMES,
  KINDS,
  leftText,
  renewedDay,
  timeLeft,
  toDay,
  toneOf,
  type DueDate,
  type Kind,
} from './due';
import { DueDateSheet, KindIcon } from './DueDateSheet';
import { allowReminders } from './reminders';
import { deleteDueDate, dueDates, saveDueDate } from './store';
import { t } from '../i18n';

/**
 * The last days of one car's papers, a row for each. Its screen redraws after every change to the
 * history.
 */
export function DueDates({
  carId,
  inset = 0,
}: {
  carId: number;
  /** Beside the rows, where what holds them has no padding of its own. */
  inset?: number;
}) {
  const c = useColors();
  const now = useLocalDay();
  const [draft, setDraft] = useState<{ due: DueDate; renewing: boolean }>();
  const saved = dueDates().filter((due) => due.carId === carId);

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
  useEffect(() => retrying.keep((kind) => (draft?.due.kind === kind ? save(draft.due) : false)));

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
    setDraft({
      due: saved.find((due) => due.kind === kind) ?? {
        carId,
        kind,
        day: toDay(new Date(now)),
        daysBefore: DEFAULT_LEAD,
      },
      renewing: false,
    });
  }

  return (
    <View>
      {KINDS.map((kind, i) => {
        const due = saved.find((d) => d.kind === kind);
        const days = due && daysLeft(due.day, now);
        const left = days === undefined ? undefined : timeLeft(days);
        const tone = due && toneOf(due, now);
        const { color, on } = toneColors(c, tone);
        const name = t(KIND_NAMES[kind]);
        const lastDay = due ? date(fromDay(due.day).getTime()) : t('Son günü girilmedi');
        return (
          <View
            key={kind}
            style={[
              { paddingHorizontal: inset },
              i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={[
                name,
                lastDay,
                days === undefined ? t('Tarih ekle') : leftText(days),
              ].join(', ')}
              accessibilityHint={due && t('Tarihi değiştirir')}
              onPress={() => open(kind)}
              style={({ pressed }) => [s.row, { opacity: pressed ? 0.55 : 1 }]}
            >
              <KindIcon kind={kind} tone={tone} />
              <View style={s.flex}>
                <Text style={[s.name, { color: c.text }]}>{name}</Text>
                <Text style={[s.day, { color: c.muted }]}>{lastDay}</Text>
              </View>
              {left ? (
                <View style={s.left}>
                  <Text
                    maxFontSizeMultiplier={1.3}
                    // A word takes more room than a number.
                    style={[s.big, (days === 0 || days === 1) && s.word, { color }]}
                  >
                    {left.big}
                  </Text>
                  <Text style={[s.words, { color: on ? color : c.muted }]}>{left.small}</Text>
                </View>
              ) : (
                <View style={[s.pill, { backgroundColor: c.accent + '1a' }]}>
                  <Text style={[s.pillText, { color: c.accent }]}>{t('Tarih ekle')}</Text>
                </View>
              )}
            </Pressable>
            {due && on && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('{kind}: Yeniledim', { kind: name })}
                onPress={() =>
                  setDraft({ due: { ...due, day: renewedDay(due.day, now) }, renewing: true })
                }
                style={({ pressed }) => [
                  s.renew,
                  { backgroundColor: color, opacity: pressed ? 0.65 : 1 },
                ]}
              >
                <Icon name="ok" color={on} size={19} />
                <Text style={[s.renewText, { color: on }]}>{t('Yeniledim')}</Text>
              </Pressable>
            )}
          </View>
        );
      })}
      {draft && (
        <DueDateSheet
          due={draft.due}
          carName={cars().find(({ id }) => id === carId)?.name ?? ''}
          renewing={draft.renewing}
          now={now}
          change={(due) => setDraft({ ...draft, due })}
          save={() => save(draft.due)}
          remove={
            !draft.renewing && saved.some((due) => due.kind === draft.due.kind)
              ? () => remove(draft.due.kind)
              : undefined
          }
          close={() => setDraft(undefined)}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  row: { minHeight: 78, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  name: { fontSize: 16, fontWeight: '600' },
  day: { fontSize: 14 },
  left: { alignItems: 'flex-end', flexShrink: 1, maxWidth: '45%' },
  big: { fontSize: 32, fontWeight: '700', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  word: { fontSize: 22, letterSpacing: -0.5 },
  words: { fontSize: 13, textAlign: 'right' },
  pill: { borderRadius: 18, paddingHorizontal: 13, paddingVertical: 7, flexShrink: 1 },
  pillText: { fontWeight: '600' },
  renew: {
    minHeight: 46,
    borderRadius: 23,
    marginBottom: 16,
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  renewText: { fontSize: 15, fontWeight: '600', flexShrink: 1 },
});
