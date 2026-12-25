import { Pressable, StyleSheet, Text } from 'react-native';
import { useColors } from '../screens/colors';
import { useLocalDay } from '../screens/useLocalDay';
import { daysLeft, dueSoon, KIND_NAMES, leftText } from './due';
import { activeDueDates } from './store';

/** Says which papers of any car end soon or have ended. A tap leads to where the date is changed. */
export function DueCard({ onOpen }: { onOpen: () => void }) {
  const c = useColors();
  const now = useLocalDay();
  const soon = dueSoon(activeDueDates(), now);
  if (soon.length === 0) return null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint="Araçlarım sayfasını açar"
      onPress={onOpen}
      style={({ pressed }) => [s.card, { backgroundColor: c.panel, opacity: pressed ? 0.65 : 1 }]}
    >
      {soon.map((due) => (
        <Text key={due.carId + due.kind} style={[s.text, { color: c.text }]}>
          {due.carName} · {KIND_NAMES[due.kind]}{' '}
          <Text style={{ color: c.amber, fontWeight: '600' }}>
            {leftText(daysLeft(due.day, now))}
          </Text>
        </Text>
      ))}
      <Text style={[s.text, { color: c.accent, fontWeight: '600' }]}>Tarihi güncelle  ›</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: 20, padding: 14, gap: 6, marginTop: 12 },
  text: { fontSize: 15, lineHeight: 21 },
});
