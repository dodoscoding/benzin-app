import { GarageImage } from '../garage/GarageScreen';
import { useLocalDay } from './useLocalDay';
import { Image, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import {
  clock,
  date,
  road,
  panoRange,
  number,
  type Drive,
  type EntryActions,
  type Estimate,
  type Tracking,
  type Vehicle,
} from './model';
import { cars, Icon, pressed, s, Txt, useTheme } from './ui';

export function TrackingNotice({
  tracking,
  onSettings,
}: {
  tracking: Tracking;
  onSettings: () => void;
}) {
  const c = useTheme();
  if (tracking === 'on') return null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onSettings}
      style={(p) => [s.panel, { backgroundColor: c.panel }, pressed(p)]}
    >
      <Txt kind="button">Otomatik takip kapalı</Txt>
      <Txt color={c.muted}>
        {tracking === 'limited'
          ? 'Konum iznini “Her Zaman” olarak değiştir.'
          : 'Yolculukları kaydetmek için konum erişimini aç.'}{' '}
        Yakıt ve km girmeye devam edebilirsin.
      </Txt>
      <Txt kind="button" color={c.accent}>
        iOS ayarlarını aç ↗
      </Txt>
    </Pressable>
  );
}

type Props = EntryActions & {
  vehicle: Vehicle;
  updatedAt: number;
  estimate: Estimate;
  lastTrip?: Drive;
  tracking: Tracking;
  onSettings: () => void;
  onSystemSettings: () => void;
  onFuel: () => void;
  onTrips: () => void;
  onTrip: (trip: Drive) => void;
};

function RangePanel({ vehicle, estimate, onFuel }: Pick<Props, 'vehicle' | 'estimate' | 'onFuel'>) {
  const c = useTheme();
  const { width } = useWindowDimensions();
  const { low, displayKm } = panoRange(estimate.range);
  const color = low ? c.onAmber : c.onPrimary;
  const label = low ? 'Yakıt az' : 'Tahmini menzil';
  const percent = '%' + number(estimate.percent);
  const rangeText = number(displayKm);
  const fontSize = Math.min(84, (width - 122) / (0.66 * (rangeText.length + 1)));
  const sedan = vehicle.body === 'sedan';

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onFuel}
      accessibilityLabel={label + ', yaklaşık ' + rangeText + ' kilometre, depo ' + percent}
      accessibilityHint="Yakıt detaylarını açar"
      style={pressed}
    >
      {vehicle.finish ? (
        <GarageImage finish={vehicle.finish} />
      ) : (
        <View style={[styles.car, { aspectRatio: sedan ? 3 : 2, maxWidth: sedan ? 326 : 292 }]}>
          <View style={[styles.shadow, { bottom: sedan ? -2 : 5 }]} />
          <Image
            accessible={false}
            style={{ width: '100%', height: '100%' }}
            source={cars[vehicle.body]}
            resizeMode="contain"
          />
        </View>
      )}
      <View style={[styles.block, { backgroundColor: low ? c.amber : c.primary }]}>
        <View style={s.between}>
          <View style={[s.row, { gap: 3, flexShrink: 1 }]}>
            <Txt color={color} style={{ flexShrink: 1 }} kind="button">
              {label}
            </Txt>
            <Icon name="next" size={16} color={color} />
          </View>
          <Txt kind="heading" color={color} style={styles.percent}>
            {percent}
          </Txt>
        </View>
        <View style={styles.rangeRow}>
          <Txt
            kind="big"
            color={color}
            numberOfLines={1}
            adjustsFontSizeToFit
            maxFontSizeMultiplier={1.1}
            style={[styles.range, { fontSize, letterSpacing: -fontSize * 0.045 }]}
          >
            ~{rangeText}
          </Txt>
          <Txt kind="heading" color={color} style={styles.unit}>
            km
          </Txt>
        </View>
      </View>
    </Pressable>
  );
}

function LastTrip({
  lastTrip,
  onTrip,
  onTrips,
  today,
}: Pick<Props, 'lastTrip' | 'onTrip' | 'onTrips'> & { today: string }) {
  const c = useTheme();
  return (
    <View style={[styles.tile, { backgroundColor: c.panel }]}>
      <Txt kind="small" color={c.muted}>
        Son yolculuk
      </Txt>
      {lastTrip ? (
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Yolculuk ayrıntılarını açar"
          onPress={() => onTrip(lastTrip)}
          style={(p) => [styles.trip, pressed(p)]}
        >
          <Txt kind="big" style={styles.value} adjustsFontSizeToFit numberOfLines={1}>
            {number(lastTrip.distanceKm, 1)} km
          </Txt>
          <View>
            <Txt>{road(lastTrip)}</Txt>
            <Txt kind="small" color={c.muted}>
              {date(lastTrip.startedAt) === today ? 'Bugün' : date(lastTrip.startedAt)},{' '}
              {clock(lastTrip.startedAt)}
            </Txt>
          </View>
        </Pressable>
      ) : (
        <Txt style={styles.empty}>Henüz yolculuk yok</Txt>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Tüm yolculuklar"
        onPress={onTrips}
        style={(p) => [styles.all, pressed(p)]}
      >
        <Txt color={c.accent} kind="button">
          Tümü
        </Txt>
        <Icon name="next" size={16} color={c.accent} />
      </Pressable>
    </View>
  );
}

function Consumption({
  average,
  city,
  highway,
}: {
  average: number;
  city: number;
  highway: number;
}) {
  const c = useTheme();
  const scale = Math.max(city, highway, 10);
  return (
    <View style={[styles.tile, { backgroundColor: c.panel }]}>
      <Txt kind="small" color={c.muted}>
        Ortalama tüketim
      </Txt>
      <View style={styles.average}>
        <Txt kind="big" style={styles.value}>
          {number(average, 1)}
        </Txt>
        <Txt kind="small" color={c.muted}>
          L/100 km
        </Txt>
      </View>
      {(
        [
          ['Şehir içi', city],
          ['Şehir dışı', highway],
        ] as const
      ).map(([name, value]) => (
        <View key={name} style={styles.rate}>
          <View style={styles.rateLabel}>
            <Txt kind="small">{name}</Txt>
            <Txt kind="small" style={{ fontWeight: '600' }}>
              {number(value, 1)}
            </Txt>
          </View>
          <View style={[styles.bar, { backgroundColor: c.line }]}>
            <View
              style={[
                styles.bar,
                { width: `${(100 * value) / scale}%`, backgroundColor: c.accent },
              ]}
            />
          </View>
        </View>
      ))}
    </View>
  );
}

export function MainScreen(props: Props) {
  const c = useTheme();
  const { vehicle, estimate, updatedAt } = props;
  const today = date(useLocalDay());
  const { width, fontScale } = useWindowDimensions();
  const stack = width / fontScale < 348;
  const { low } = panoRange(estimate.range);
  const fuelColor = low ? c.onAmber : c.text;

  return (
    <ScrollView style={{ backgroundColor: c.bg }} contentContainerStyle={styles.page}>
      <View style={s.between}>
        <View style={s.flex}>
          <Txt kind="heading" accessibilityRole="header" style={{ fontSize: 21 }}>
            {vehicle.name}
          </Txt>
          <Txt kind="small" color={c.muted}>
            Güncelleme {date(updatedAt) !== today && date(updatedAt) + ' · '}
            {clock(updatedAt)}
          </Txt>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ayarlar"
          onPress={props.onSettings}
          style={(p) => [s.circle, { backgroundColor: c.panel }, pressed(p)]}
        >
          <Icon name="settings" />
        </Pressable>
      </View>
      <TrackingNotice tracking={props.tracking} onSettings={props.onSystemSettings} />
      <RangePanel vehicle={vehicle} estimate={estimate} onFuel={props.onFuel} />
      <View style={[styles.pair, stack ? { flexDirection: 'column' } : { maxHeight: 222 }]}>
        <LastTrip
          today={today}
          lastTrip={props.lastTrip}
          onTrip={props.onTrip}
          onTrips={props.onTrips}
        />
        <Consumption average={vehicle.average} city={estimate.city} highway={estimate.highway} />
      </View>
      <View style={[styles.actions, fontScale > 1.25 && { flexDirection: 'column' }]}>
        <Pressable
          accessibilityRole="button"
          onPress={props.onFill}
          style={(p) => [
            s.button,
            styles.action,
            {
              backgroundColor: low ? c.amber : c.panel,
              flexGrow: low ? 1.5 : 1,
            },
            pressed(p),
          ]}
        >
          <Icon name="pump" color={fuelColor} />
          <Txt kind="button" color={fuelColor} style={{ flexShrink: 1 }}>
            Yakıt ekle
          </Txt>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={props.onReading}
          style={(p) => [s.button, styles.action, { backgroundColor: c.panel }, pressed(p)]}
        >
          <Icon name="gauge" />
          <Txt kind="button" style={{ flexShrink: 1 }}>
            Km gir
          </Txt>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flexGrow: 1,
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 16,
    paddingHorizontal: 20,
    paddingBottom: 22,
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
  },
  car: { width: '95%', alignSelf: 'center', zIndex: 1, marginBottom: -30, marginTop: 8 },
  shadow: {
    position: 'absolute',
    height: 8,
    left: '8%',
    right: '8%',
    borderRadius: '50%',
    backgroundColor: '#07181255',
  },
  block: {
    paddingHorizontal: 20,
    paddingTop: 44,
    paddingBottom: 18,
    borderTopLeftRadius: 10,
    borderTopRightRadius: 10,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  percent: { fontSize: 25, fontVariant: ['tabular-nums'] },
  rangeRow: { flexDirection: 'row', alignItems: 'baseline', gap: 9, marginLeft: -3, marginTop: 4 },
  range: { fontWeight: '700', flexShrink: 1 },
  unit: { fontSize: 27, fontWeight: '500' },
  pair: { flexDirection: 'row', gap: 10, flexGrow: 1 },
  tile: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 'auto',
    width: '100%',
    padding: 15,
    borderRadius: 22,
    minHeight: 190,
  },
  trip: { flexGrow: 1, justifyContent: 'space-between', gap: 14 },
  empty: { flexGrow: 1, marginTop: 12 },
  all: { minHeight: 44, gap: 4, flexDirection: 'row', alignItems: 'center', marginBottom: -8 },
  value: { fontSize: 27, letterSpacing: -0.8, marginTop: 4 },
  average: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 5,
    flexWrap: 'wrap',
    marginBottom: 'auto',
  },
  rate: { gap: 4, marginTop: 12 },
  rateLabel: { flexDirection: 'row', justifyContent: 'space-between', gap: 4, flexWrap: 'wrap' },
  bar: { height: 5, borderRadius: 3 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 4 },
  action: { borderRadius: 27, flexGrow: 1, flexBasis: 0, paddingHorizontal: 8 },
});
