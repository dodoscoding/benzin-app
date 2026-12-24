import { useMemo, type ComponentType, type ReactNode } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Estimate, Fuel } from 'fuel-engine';
import { EntryButtons, Icon } from './MainScreen';
import { useColors } from './colors';
import { useLocalDay } from './useLocalDay';
import { fuelDate, fuelPageData } from './fuelPage';
import type { Fill } from './entries';
import { number } from './trips';

export type DialProps = { fuel: Fuel; tankLitres: number };
type Props = {
  estimate: Estimate;
  tankLitres: number;
  fillUps: readonly Fill[];
  Dial: ComponentType<DialProps>;
  /** Station questions, when this page stands in for the main screen. */
  cards?: ReactNode;
  back: () => void;
  onFill: () => void;
  onReading: () => void;
};

export function FuelScreen({
  estimate,
  tankLitres,
  fillUps,
  Dial,
  cards,
  back,
  onFill,
  onReading,
}: Props) {
  const c = useColors();
  const now = useLocalDay();
  const data = useMemo(() => fuelPageData(estimate, fillUps, now), [estimate, fillUps, now]);
  const { fuel } = estimate;
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }} onAccessibilityEscape={back}>
      <View style={s.header}>
        <Pressable
          accessibilityLabel="Geri"
          accessibilityRole="button"
          onPress={back}
          style={s.icon}
        >
          <Icon name="back" color={c.text} size={24} />
        </Pressable>
        <Text accessibilityRole="header" style={[s.title, { color: c.text }]}>
          Yakıt
        </Text>
      </View>
      <FlatList
        data={data.fills}
        keyExtractor={(item, index) => item.time + '-' + index}
        contentContainerStyle={s.content}
        ListHeaderComponent={
          <>
            {cards}
            {fuel ? (
              <View
                accessible
                accessibilityLabel={
                  'Tahmini menzil ' +
                  number(fuel.rangeKm) +
                  ' kilometre, depo yüzde ' +
                  Math.round((fuel.litres / tankLitres) * 100) +
                  ' dolu, ' +
                  number(fuel.litres, 1) +
                  ' litre'
                }
              >
                <Dial fuel={fuel} tankLitres={tankLitres} />
              </View>
            ) : null}
            <View style={s.span}>
              <Text style={[s.title, { fontSize: 19, color: c.text, textAlign: 'center' }]}>
                {data.span ?? 'Yakıt seviyesi bilinmiyor'}
              </Text>
              <Text style={[s.small, { color: c.muted, textAlign: 'center' }]}>
                {fuel
                  ? 'Gerçek menzil bu aralıkta olabilir'
                  : 'Menzili görmek için depoyu doldurduğunda yakıt ekle.'}
              </Text>
              {data.warnings.map((warning) => (
                <Text
                  key={warning}
                  accessibilityRole="alert"
                  style={[s.small, { color: c.amber, textAlign: 'center' }]}
                >
                  {warning}
                </Text>
              ))}
            </View>
            <View style={{ borderTopColor: c.line, borderTopWidth: 1 }}>
              {[
                ['Şehir içi tüketim', data.city],
                ['Şehir dışı tüketim', data.highway],
                ['Son düzeltme', data.correction],
              ].map(([label, value]) => (
                <View accessible key={label} style={[s.row, s.fact, { borderColor: c.line }]}>
                  <Text style={[s.text, { color: c.text }]}>{label}</Text>
                  <Text style={[s.strong, { color: c.text }]}>{value}</Text>
                </View>
              ))}
            </View>
            <Text
              accessibilityRole="header"
              style={[s.title, { fontSize: 17, marginTop: 22, marginBottom: 4, color: c.text }]}
            >
              Yakıt alımları
            </Text>
          </>
        }
        renderItem={({ item }) => (
          <View accessible style={[s.row, s.fill, { borderColor: c.line }]}>
            <View>
              <Text style={[s.text, { color: c.text }]}>{fuelDate(item.time, now)}</Text>
              <Text style={[s.small, { color: c.muted }]}>
                {item.full ? 'Depo doldu' : 'Kısmi alım'}
              </Text>
            </View>
            <Text style={[s.strong, { color: c.text }]}>{number(item.litres, 1)} L</Text>
          </View>
        )}
        ListEmptyComponent={
          <Text style={[s.text, { color: c.muted, paddingVertical: 12 }]}>
            Henüz yakıt alımı yok. İlk kaydın için “Yakıt ekle”ye dokun.
          </Text>
        }
        ListFooterComponent={
          <View style={{ paddingTop: 8 }}>
            <EntryButtons low={fuel?.lowFuel ?? false} onFill={onFill} onReading={onReading} />
          </View>
        }
      />
    </View>
  );
}

const s = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingLeft: 12, gap: 6, paddingTop: 8 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 20, fontWeight: '600' },
  content: { paddingHorizontal: 22, paddingTop: 6, paddingBottom: 16 },
  span: { alignItems: 'center', gap: 4, marginTop: 18, marginBottom: 22 },
  text: { fontSize: 15, lineHeight: 21 },
  small: { fontSize: 13, lineHeight: 18 },
  strong: { fontSize: 15, lineHeight: 21, fontWeight: '600', fontVariant: ['tabular-nums'] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    columnGap: 10,
    borderBottomWidth: 1,
  },
  fact: { paddingVertical: 12 },
  fill: { minHeight: 58, paddingVertical: 11 },
});
