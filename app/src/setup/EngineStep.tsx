import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useColors, useDark } from '../screens/colors';
import type { Engine } from './carFinder';
import { BADGE, mix } from './tone';
import { Choice, Row } from './ui';
import { decimalSign, t, type Text as Words } from '../i18n';

const FUELS = { petrol: null, diesel: 'dizel', hybrid: 'hibrit' } as const;
const GEARBOXES = { manual: 'Manuel', automatic: 'Otomatik' } as const;
/** The drop of each fuel, in the light and the dark theme. */
const DROPS = {
  light: { petrol: '#c25e00', diesel: '#0a63d6', hybrid: '#1b7f3b' },
  dark: { petrol: '#ffa040', diesel: '#4dacff', hybrid: '#48d17a' },
};
const DROP = 'M12 2.5C12 2.5 5 10.5 5 15a7 7 0 0 0 14 0c0-4.5-7-12.5-7-12.5z';

/** Filters of one pair exclude each other. */
const FILTERS: [Words, (engine: Engine) => boolean][][] = [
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
        style={[
          s.unknown,
          { borderColor: c.accent, backgroundColor: mix(c.accent, c.panel, 0.12) },
        ]}
      >
        <View style={{ flex: 1 }}>
          <Text style={[s.strong, { color: c.accent }]}>{t('Motorumu bilmiyorum')}</Text>
          <Text style={{ color: c.muted }}>{t('Bu yılın tipik değerleriyle devam et')}</Text>
        </View>
        <Text style={{ color: c.accent, fontSize: 24 }}>›</Text>
      </Pressable>
      {count > UNFILTERED && (
        <Row>
          {FILTERS.flatMap((pair, i) =>
            pair.map(([name]) => (
              <Choice
                key={name}
                label={t(name)}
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
  const drop = DROPS[useDark() ? 'dark' : 'light'];
  const { fuel, gearbox, hp, body, tank, average } = engine;
  const extra = FUELS[fuel];
  const name = engine.title === 'Motor' ? t('Motor') : engine.title;
  const title = extra ? `${name} ${t(extra)}` : name;
  const details = [gearbox && t(GEARBOXES[gearbox]), hp && hp + ' HP', body].filter(Boolean);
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
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[s.badge, { backgroundColor: mix(drop[fuel], c.panel, BADGE) }]}
      >
        <Svg width={20} height={20} viewBox="0 0 24 24">
          <Path d={DROP} fill={drop[fuel]} />
        </Svg>
      </View>
      <View style={s.words}>
        <View style={s.name}>
          <Text style={[s.strong, { color: c.text }]}>{title}</Text>
          <Text style={{ color: c.muted }}>{details.join(', ')}</Text>
        </View>
        <View style={{ alignItems: 'flex-end', marginLeft: 'auto' }}>
          <Text style={{ color: c.muted }}>
            {t('{litres} L depo', { litres: decimalSign(tank) })}
          </Text>
          <Text style={{ color: c.muted }}>~{decimalSign(average)} L/100 km</Text>
        </View>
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
    alignItems: 'center',
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  badge: {
    width: 36,
    height: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  words: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  // Long details wrap in their column before the numbers move below it.
  name: { flexGrow: 1, flexShrink: 1, flexBasis: 130 },
  first: { borderTopLeftRadius: 18, borderTopRightRadius: 18 },
  last: { borderBottomLeftRadius: 18, borderBottomRightRadius: 18, borderBottomWidth: 0 },
});
