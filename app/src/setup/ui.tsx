import { type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { BodyType } from '../db/rules';
import { useColors } from '../screens/colors';

/** A colour laid over another one, both as #rrggbb. */
export function mix(colour: string, ground: string, share: number) {
  return (
    '#' +
    [1, 3, 5]
      .map((i) => {
        const [over, under] = [colour, ground].map((hex) => parseInt(hex.slice(i, i + 2), 16));
        return Math.round(under + (over - under) * share)
          .toString(16)
          .padStart(2, '0');
      })
      .join('')
  );
}

export function Link({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={s.link}>
      <Text style={[s.strong, { color: c.accent }]}>{label}</Text>
    </Pressable>
  );
}

/** A choice among several, filled while it is the chosen one. */
export function Choice({
  label,
  selected,
  onPress,
  basis,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  /** The least width, from which the choices share their row. */
  basis: number;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[s.choice, { flexBasis: basis, backgroundColor: selected ? c.accent : c.panel }]}
    >
      <Text style={[s.strong, { color: selected ? c.onAccent : c.text }]}>{label}</Text>
    </Pressable>
  );
}

const BODY_TYPES: [BodyType, string][] = [
  ['sedan', 'Sedan'],
  ['hatchback', 'Hatchback'],
  ['suv', 'SUV'],
];

export function BodyTypes({
  chosen,
  onChange,
}: {
  chosen: BodyType;
  onChange: (bodyType: BodyType) => void;
}) {
  return (
    <Row>
      {BODY_TYPES.map(([bodyType, label]) => (
        <Choice
          key={bodyType}
          label={label}
          selected={chosen === bodyType}
          onPress={() => onChange(bodyType)}
          basis={96}
        />
      ))}
    </Row>
  );
}

export const Row = ({ children }: { children: ReactNode }) => <View style={s.row}>{children}</View>;

export function Card({ children }: { children: ReactNode }) {
  const c = useColors();
  return <View style={[s.card, { backgroundColor: c.panel }]}>{children}</View>;
}

const s = StyleSheet.create({
  link: { minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' },
  strong: { fontSize: 16, fontWeight: '600' },
  choice: {
    flexGrow: 1,
    minHeight: 48,
    borderRadius: 14,
    padding: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { borderRadius: 22, padding: 16, gap: 14 },
});
