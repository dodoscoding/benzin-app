import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useColors } from './colors';

/** The way back from a page to the list it was opened from. */
export function Back({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={s.back}>
      <Text style={[s.label, { color: c.accent, fontWeight: '600' }]}>‹ {label}</Text>
    </Pressable>
  );
}

/** Rows that belong together, with an explanation below them where one is needed. */
export function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={{ gap: 7 }}>
      <Text accessibilityRole="header" style={[s.groupTitle, { color: c.muted }]}>
        {title}
      </Text>
      <View style={[s.group, { backgroundColor: c.panel }]}>{children}</View>
      {note && <Text style={[s.note, { color: c.muted }]}>{note}</Text>}
    </View>
  );
}

export function Row({
  label,
  detail,
  onPress,
  first,
  color,
  value,
  opens = true,
}: {
  label: string;
  /** A second line under the label. */
  detail?: string;
  /** Without it the row only tells something. */
  onPress?: () => void;
  first?: boolean;
  color?: string;
  /** What is set now, at the end of the row. */
  value?: string;
  /** Whether it leads to another page, which the arrow says. */
  opens?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      disabled={!onPress}
      onPress={onPress}
      style={({ pressed }) => [
        s.row,
        !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line },
        { opacity: pressed ? 0.55 : 1 },
      ]}
    >
      <View style={{ flexShrink: 1 }}>
        <Text style={[s.label, { flexShrink: 0, color: color ?? c.text }]}>{label}</Text>
        {!!detail && <Text style={[s.state, { color: c.muted }]}>{detail}</Text>}
      </View>
      <View style={s.end}>
        {!!value && <Text style={[s.label, { color: c.muted }]}>{value}</Text>}
        {opens && <Text style={[s.label, { color: c.muted }]}>›</Text>}
      </View>
    </Pressable>
  );
}

export const s = StyleSheet.create({
  page: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 24, gap: 22 },
  title: { fontSize: 26, lineHeight: 44, fontWeight: '700', marginBottom: -10 },
  back: { minHeight: 44, justifyContent: 'center', marginBottom: -12 },
  groupTitle: { fontSize: 14, lineHeight: 20, fontWeight: '600', marginLeft: 16 },
  group: { borderRadius: 18, paddingHorizontal: 16 },
  note: { fontSize: 13, lineHeight: 18, marginHorizontal: 16 },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  label: { fontSize: 16, lineHeight: 22, flexShrink: 1 },
  end: { flexDirection: 'row', gap: 8, marginLeft: 'auto', flexShrink: 1 },
  state: { fontSize: 13, lineHeight: 18 },
});
