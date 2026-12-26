import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useColors } from '../screens/colors';
import { useLocalDay } from '../screens/useLocalDay';
import { daysLeft, dueSoon, KIND_NAMES, KINDS, leftText } from './due';
import { activeDueDates } from './store';
import { t } from '../i18n';

/**
 * The seyrüsefer and insurance of the car on the main screen. Always there, also before a date is
 * entered, so that nobody has to look for it. Names other cars only when theirs end soon.
 */
export function PapersCard({ carId, onOpen }: { carId: number; onOpen: () => void }) {
  const c = useColors();
  const now = useLocalDay();
  const dues = activeDueDates();
  const others = dueSoon(dues, now).filter((due) => due.carId !== carId);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={t('Tarihleri eklemek veya değiştirmek için açar')}
      onPress={onOpen}
      style={({ pressed }) => [s.card, { backgroundColor: c.panel, opacity: pressed ? 0.65 : 1 }]}
    >
      <View style={s.row}>
        {KINDS.map((kind) => {
          const due = dues.find((d) => d.carId === carId && d.kind === kind);
          const left = due && daysLeft(due.day, now);
          const soon = due && left !== undefined && left <= due.daysBefore;
          return (
            <View key={kind} style={s.half}>
              <Text style={[s.small, { color: c.muted }]}>{t(KIND_NAMES[kind])}</Text>
              <Text style={[s.strong, { color: !due ? c.accent : soon ? c.amber : c.text }]}>
                {left === undefined ? t('+ Tarih ekle') : leftText(left)}
              </Text>
            </View>
          );
        })}
        <Text style={[s.strong, { color: c.muted }]}>›</Text>
      </View>
      {others.map((due) => (
        <Text key={due.carId + due.kind} style={[s.small, { color: c.amber }]}>
          {due.carName} · {t(KIND_NAMES[due.kind])} {leftText(daysLeft(due.day, now))}
        </Text>
      ))}
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: 20, paddingVertical: 12, paddingHorizontal: 16, gap: 6, marginTop: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  half: { flex: 1 },
  small: { fontSize: 13, lineHeight: 20 },
  strong: { fontSize: 15, lineHeight: 21, fontWeight: '600' },
});
