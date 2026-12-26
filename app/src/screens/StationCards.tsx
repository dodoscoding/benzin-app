import { useCallback, useSyncExternalStore } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import type { StationQuestion, StationQuestions } from '../stations/stationQuestions';
import { selected } from '../haptics';
import { useColors } from './colors';
import { fuelDate } from './fuelPage';
import { clock, date } from './trips';
import { useLocalDay } from './useLocalDay';
import { t } from '../i18n';

/** "Saat 14:20", or "22 Aralık, saat 14:20" for an earlier day. */
function stopTime(time: number, now: number) {
  if (date(time) === date(now)) return t('Saat {time}', { time: clock(time) });
  return t('{day}, saat {time}', { day: fuelDate(time, now), time: clock(time) });
}

/** One card for each station question that is due. Nothing without any. */
export function StationCards({
  questions,
  onFill,
}: {
  questions: StationQuestions;
  onFill: (question: StationQuestion, full: boolean) => void;
}) {
  const c = useColors();
  const now = useLocalDay();
  const subscribe = useCallback(
    (listener: () => void) => {
      const stop = questions.subscribe(listener);
      const appState = AppState.addEventListener('change', (state) => {
        if (state === 'active') listener(); // a question may have become due while the phone slept
      });
      return () => {
        stop();
        appState.remove();
      };
    },
    [questions],
  );
  const due = useSyncExternalStore(subscribe, questions.read);
  if (due.length === 0) return null;
  return (
    <View style={s.cards}>
      {due.map((question) => {
        const when = stopTime(question.stoppedAt, now);
        const answers = [
          [
            t('Depo doldu'),
            () => {
              selected();
              onFill(question, true);
            },
          ],
          [
            t('Kısmi alım'),
            () => {
              selected();
              onFill(question, false);
            },
          ],
          [t('Almadım'), () => questions.decline(question.id)],
        ] as const;
        return (
          <View key={question.id} style={[s.card, { backgroundColor: c.panel }]}>
            <Text style={[s.text, { color: c.text }]}>
              {t('{when}: istasyonda durdun. Yakıt aldın mı?', { when })}
            </Text>
            <View style={s.answers}>
              {answers.map(([label, onPress]) => (
                <Pressable
                  key={label}
                  accessibilityRole="button"
                  // The time tells the buttons of several cards apart.
                  accessibilityLabel={label + ', ' + when}
                  onPress={onPress}
                  style={({ pressed }) => [
                    s.answer,
                    { backgroundColor: c.bg, opacity: pressed ? 0.65 : 1 },
                  ]}
                >
                  <Text style={[s.strong, { color: c.text }]}>{label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  cards: { gap: 10, marginTop: 12, marginBottom: 4 },
  card: { borderRadius: 20, padding: 14, gap: 12 },
  text: { fontSize: 15, lineHeight: 21 },
  strong: { fontSize: 15, lineHeight: 21, fontWeight: '600', textAlign: 'center' },
  answers: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  answer: {
    flexGrow: 1,
    minHeight: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
});
