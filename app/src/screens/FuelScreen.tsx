import { useMemo } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Estimate } from 'fuel-engine';
import { EntryButtons, Icon } from './MainScreen';
import { FuelDial } from './FuelDial';
import { useColors } from './colors';
import { useLocalDay } from './useLocalDay';
import { fuelDate, fuelPageData, tankPercent } from './fuelPage';
import type { Fill } from './entries';
import { number } from './trips';
import { t } from '../i18n';

export type SavedFill = Fill & { id: number };

type Props = {
  estimate: Estimate;
  tankLitres: number;
  fillUps: readonly (Fill & { id?: number })[];
  /** Opens a saved fill-up. Without it, or without an id, its row is only read. */
  onEdit?: (fill: SavedFill) => void;
  onEnterLevel: () => void;
  back: () => void;
  onFill: () => void;
  onReading: () => void;
};

export function FuelScreen({
  estimate,
  tankLitres,
  fillUps,
  onEdit,
  onEnterLevel,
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
          accessibilityLabel={t('Geri')}
          accessibilityRole="button"
          onPress={back}
          style={s.icon}
        >
          <Icon name="back" color={c.text} size={24} />
        </Pressable>
        <Text accessibilityRole="header" style={[s.title, { color: c.text }]}>
          {t('Yakıt')}
        </Text>
      </View>
      <FlatList
        data={data.fills}
        keyExtractor={(item, index) => item.time + '-' + index}
        contentContainerStyle={s.content}
        ListHeaderComponent={
          <>
            <View
              accessible={fuel !== null}
              accessibilityLabel={
                fuel
                  ? t('Tahmini menzil {km} kilometre, depo yüzde {percent} dolu, {litres} litre', {
                      km: number(fuel.rangeKm),
                      percent: tankPercent(fuel.litres, tankLitres),
                      litres: number(fuel.litres, 1),
                    })
                  : undefined
              }
            >
              <FuelDial fuel={fuel} tankLitres={tankLitres} />
            </View>
            <View style={s.span}>
              <Text style={[s.title, { fontSize: 19, color: c.text, textAlign: 'center' }]}>
                {data.span ?? t('Yakıt seviyesi bilinmiyor')}
              </Text>
              <Text style={[s.small, { color: c.muted, textAlign: 'center' }]}>
                {fuel
                  ? t('Gerçek menzil bu aralıkta olabilir')
                  : t(
                      'Menzili görmek için göstergendeki seviyeyi gir ya da depoyu doldurduğunda yakıt ekle.',
                    )}
              </Text>
              {!fuel && (
                <Pressable
                  accessibilityRole="button"
                  onPress={onEnterLevel}
                  style={({ pressed }) => [
                    s.level,
                    { backgroundColor: c.accent, opacity: pressed ? 0.65 : 1 },
                  ]}
                >
                  <Text style={[s.strong, { color: c.onAccent }]}>{t('Seviyeyi gir')}</Text>
                </Pressable>
              )}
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
                [t('Şehir içi tüketim'), data.city],
                [t('Şehir dışı tüketim'), data.highway],
                [t('Son düzeltme'), data.correction],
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
              {t('Yakıt alımları')}
            </Text>
          </>
        }
        renderItem={({ item }) => {
          const { id } = item;
          const edit = onEdit && id !== undefined ? () => onEdit({ ...item, id }) : undefined;
          const row = (
            <>
              <View>
                <Text style={[s.text, { color: c.text }]}>{fuelDate(item.time, now)}</Text>
                <Text style={[s.small, { color: c.muted }]}>
                  {item.full ? t('Depo doldu') : t('Kısmi alım')}
                </Text>
              </View>
              <View style={s.amount}>
                <Text style={[s.strong, { color: c.text }]}>{number(item.litres, 1)} L</Text>
                {edit && <Icon name="next" color={c.muted} size={18} />}
              </View>
            </>
          );
          const style = [s.row, s.fill, { borderColor: c.line }];
          return edit ? (
            <Pressable
              accessibilityRole="button"
              accessibilityHint={t('Kaydı düzenlemek için açar')}
              onPress={edit}
              style={({ pressed }) => [style, { opacity: pressed ? 0.6 : 1 }]}
            >
              {row}
            </Pressable>
          ) : (
            <View accessible style={style}>
              {row}
            </View>
          );
        }}
        ListEmptyComponent={
          <Text style={[s.text, { color: c.muted, paddingVertical: 12 }]}>
            {t('Henüz yakıt alımı yok. İlk kaydın için “Yakıt ekle”ye dokun.')}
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
  level: {
    alignSelf: 'stretch',
    minHeight: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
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
  amount: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
