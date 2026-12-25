import type { ReactNode } from 'react';
import { FlatList, View } from 'react-native';
import { clock, date, number, type EntryActions, type Estimate, type Fill } from './model';
import { Entries, Header, Icon, Panel, s, Txt, useTheme } from './ui';

type Props = EntryActions & { estimate: Estimate; dial: ReactNode; fills: Fill[] };

export function FuelScreen({ estimate, dial, fills, onFill, onReading }: Props) {
  const c = useTheme();
  return (
    <FlatList
      contentContainerStyle={s.page}
      style={{ backgroundColor: c.bg }}
      data={[...fills].sort((a, b) => b.time - a.time)}
      keyExtractor={(item, index) => item.time + '-' + index}
      ListHeaderComponent={
        <View style={{ gap: 20 }}>
          <Header title="Yakıt" />
          <Panel>
            {dial}
            <View style={{ alignItems: 'center', gap: 6 }}>
              <Txt color={c.muted} kind="small">
                Tahmini menzil aralığı
              </Txt>
              <Txt kind="title">
                {number(estimate.minKm)}–{number(estimate.maxKm)} km
              </Txt>
            </View>
          </Panel>
          <Entries onFill={onFill} onReading={onReading} />
          <Panel>
            <View style={s.between}>
              <Txt kind="heading">Tüketim</Txt>
              <Txt color={c.muted} kind="small">
                L/100 km
              </Txt>
            </View>
            <View style={s.row}>
              <Icon name="city" />
              <Txt style={s.flex}>Şehir içi</Txt>
              <Txt kind="heading">{number(estimate.city, 1)}</Txt>
            </View>
            <View style={s.row}>
              <Icon name="road" />
              <Txt style={s.flex}>Şehir dışı</Txt>
              <Txt kind="heading">{number(estimate.highway, 1)}</Txt>
            </View>
            <Txt color={c.muted} kind="small">
              Son düzeltme · {date(estimate.correctedAt)}
            </Txt>
          </Panel>
          <Txt kind="heading">Yakıt alımları</Txt>
        </View>
      }
      ListEmptyComponent={
        <Panel>
          <Txt kind="button">Henüz yakıt alımı yok</Txt>
          <Txt color={c.muted}>İlk dolumunu “Yakıt ekle” ile kaydet.</Txt>
        </Panel>
      }
      renderItem={({ item }) => (
        <View style={[s.row, s.panel, { backgroundColor: c.panel }]}>
          <Icon name="pump" />
          <View style={s.flex}>
            <Txt kind="button">{item.full ? 'Tam dolum' : 'Kısmi dolum'}</Txt>
            <Txt color={c.muted} kind="small">
              {date(item.time)} · {clock(item.time)}
            </Txt>
          </View>
          <Txt kind="heading">{number(item.litres, 2)} L</Txt>
        </View>
      )}
    />
  );
}
