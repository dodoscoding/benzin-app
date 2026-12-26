import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useColors } from '../screens/colors';
import type { Engine } from './carFinder';
import { Choice, Row } from './ui';

const decimal = (n: number) => String(n).replace('.', ',');
const FUELS = { petrol: '', diesel: ' dizel', hybrid: ' hibrit' };
const GEARBOXES = { manual: 'Manuel', automatic: 'Otomatik' };

/** Filters of one pair exclude each other. */
const FILTERS: [string, (engine: Engine) => boolean][][] = [
  [
    ['Benzin', (e) => e.fuel !== 'diesel'],
    ['Dizel', (e) => e.fuel === 'diesel'],
  ],
  [
    ['Manuel', (e) => e.gearbox === 'manual'],
    ['Otomatik', (e) => e.gearbox === 'automatic'],
  ],
];
/** Up to this many engines are read at a glance. */
const UNFILTERED = 6;

/** The chosen filter of each pair. */
export type Filters = (string | undefined)[];

export const filtered = (engines: Engine[], chosen: Filters) =>
  engines.filter((engine) =>
    FILTERS.every((pair, i) => pair.find(([name]) => name === chosen[i])?.[1](engine) ?? true),
  );

/** What stands above the list of engines. */
export function EngineChoices({
  count,
  filters,
  onFilters,
  onUnknown,
}: {
  count: number;
  filters: Filters;
  onFilters: (filters: Filters) => void;
  onUnknown: () => void;
}) {
  const c = useColors();
  return (
    <View style={{ gap: 14 }}>
      <Pressable
        accessibilityRole="button"
        onPress={onUnknown}
        style={[s.unknown, { borderColor: c.accent }]}
      >
        <View style={{ flex: 1 }}>
          <Text style={[s.strong, { color: c.accent }]}>Motorumu bilmiyorum</Text>
          <Text style={{ color: c.muted }}>Bu yılın tipik değerleriyle devam et</Text>
        </View>
        <Text style={{ color: c.accent, fontSize: 24 }}>›</Text>
      </Pressable>
      {count > UNFILTERED && (
        <Row>
          {FILTERS.flatMap((pair, i) =>
            pair.map(([name]) => (
              <Choice
                key={name}
                label={name}
                selected={filters[i] === name}
                onPress={() => {
                  const next = [...filters];
                  next[i] = filters[i] === name ? undefined : name;
                  onFilters(next);
                }}
                basis={76}
              />
            )),
          )}
        </Row>
      )}
    </View>
  );
}

export function EngineRow({
  engine,
  first,
  last,
  onPress,
}: {
  engine: Engine;
  first: boolean;
  last: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  const { title, fuel, gearbox, hp, body, tank, average } = engine;
  const details = [gearbox && GEARBOXES[gearbox], hp && hp + ' HP', body].filter(Boolean);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        s.engine,
        { backgroundColor: c.panel, borderColor: c.line, opacity: pressed ? 0.6 : 1 },
        first && s.first,
        last && s.last,
      ]}
    >
      <View style={{ flexShrink: 1 }}>
        <Text style={[s.strong, { color: c.text }]}>{title + FUELS[fuel]}</Text>
        <Text style={{ color: c.muted }}>{details.join(', ')}</Text>
      </View>
      <View style={{ alignItems: 'flex-end', marginLeft: 'auto' }}>
        <Text style={{ color: c.muted }}>{decimal(tank)} L depo</Text>
        <Text style={{ color: c.muted }}>~{decimal(average)} L/100 km</Text>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  unknown: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 68,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 18,
    borderWidth: 1.5,
  },
  strong: { fontSize: 16, fontWeight: '600' },
  engine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  first: { borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  last: { borderBottomLeftRadius: 18, borderBottomRightRadius: 18, borderBottomWidth: 0 },
});
