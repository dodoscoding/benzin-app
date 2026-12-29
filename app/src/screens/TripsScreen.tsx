import { type ReactNode, useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type TextProps,
} from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import type { ReadRoute } from '../fuel/historySource';
import type { Position } from '../tracking/trip';
import { routeLine } from './route';
import { useLocalDay } from './useLocalDay';
import {
  clock,
  counted,
  firstPeriod,
  periodBars,
  timeText,
  totals,
  tripsWithin,
  type Bar,
  type Period,
  date,
  duration,
  groupTrips,
  isHighway,
  number,
  road,
  tripTimes,
  type Drive,
} from './trips';
import { openMap } from '../popup/links';
import { PopupHost } from '../popup/PopupHost';
import { useColors } from './colors';
import { t, type Text as Words } from '../i18n';

const icons = {
  city: require('./icons/city.png'),
  road: require('./icons/road.png'),
  back: require('./icons/back.png'),
};

function Icon({
  name,
  color,
  size = 22,
}: {
  name: keyof typeof icons;
  color: string;
  size?: number;
}) {
  return (
    <Image
      accessible={false}
      source={icons[name]}
      style={{ width: size, height: size, tintColor: color }}
    />
  );
}

type TripTextProps = TextProps & {
  kind?: 'heading' | 'button' | 'body' | 'small';
  color: string;
};

function Txt({ kind = 'body', color, style, ...props }: TripTextProps) {
  return <Text {...props} style={[styles[kind], { color }, style]} />;
}

const pressed = ({ pressed }: { pressed: boolean }) => pressed && { opacity: 0.6 };

/** The road that was driven, without a map: positions stay on the phone. */
function RouteDrawing({
  points,
  width,
  height,
  color,
  large = false,
}: {
  points: readonly Position[];
  width: number;
  height: number;
  color: string;
  large?: boolean;
}) {
  const c = useColors();
  const line = useMemo(
    () => routeLine(points, width, height, large ? 26 : 10),
    [points, width, height, large],
  );
  if (!line) return null;
  const { d, start, end } = line;
  return (
    <Svg width={width} height={height}>
      {large && (
        <Path
          d={d}
          fill="none"
          stroke={color}
          strokeOpacity={0.18}
          strokeWidth={12}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      <Path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth={large ? 4 : 2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Circle
        cx={start.x}
        cy={start.y}
        r={large ? 6 : 2.6}
        fill={c.panel}
        stroke={color}
        strokeWidth={large ? 3.5 : 1.8}
      />
      <Circle
        cx={end.x}
        cy={end.y}
        r={large ? 8 : 3.6}
        fill={color}
        stroke={c.panel}
        strokeWidth={large ? 3 : 1.5}
      />
    </Svg>
  );
}

const THUMB = 58;
const noRoute: Position[] = [];
type RowProps = { trip: Drive; readRoute?: ReadRoute; onOpen: (trip: Drive) => void };

function TripRow({ trip, readRoute, onOpen }: RowProps) {
  const c = useColors();
  const distance = number(trip.distanceKm, 1) + ' km';
  const label = trip.excluded ? t('Başka araç') : road(trip);
  const times = tripTimes(trip);
  const facts = duration(trip) + (trip.excluded ? '' : ' · ' + number(trip.fuelLitres, 1) + ' L');
  const route = useMemo(() => readRoute?.(trip) ?? noRoute, [readRoute, trip]);
  const color = trip.excluded ? c.muted : c.accent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        label,
        date(trip.startedAt),
        times,
        distance,
        facts,
        trip.excluded && t('yakıt hesabı dışında'),
      ]
        .filter(Boolean)
        .join(', ')}
      accessibilityHint={t('Yolculuk ayrıntılarını açar')}
      onPress={() => onOpen(trip)}
      style={(p) => [styles.row, styles.item, { backgroundColor: c.panel }, pressed(p)]}
    >
      <View style={[styles.thumb, { backgroundColor: c.bg }]}>
        {routeLine(route, THUMB, THUMB, 10) ? (
          <RouteDrawing points={route} width={THUMB} height={THUMB} color={color} />
        ) : (
          <Icon name={isHighway(trip) ? 'road' : 'city'} color={color} />
        )}
      </View>
      <View style={styles.flex}>
        <Txt kind="button" color={trip.excluded ? c.muted : c.text}>
          {times}
        </Txt>
        <Txt kind="small" color={c.muted}>
          {label}
        </Txt>
      </View>
      <View style={styles.distance}>
        <Txt
          kind="button"
          color={trip.excluded ? c.muted : c.text}
          style={[styles.km, trip.excluded && { textDecorationLine: 'line-through' }]}
        >
          {distance}
        </Txt>
        <Txt kind="small" color={c.muted}>
          {facts}
        </Txt>
      </View>
    </Pressable>
  );
}

const periods: [Period, Words][] = [
  ['week', '7 gün'],
  ['month', '30 gün'],
  ['all', 'Tümü'],
];
const CHART = 96;

/** The distance and fuel of a period. A bar can be tapped to see only that day or month. */
function Summary({
  period,
  onPeriod,
  bars,
  picked,
  onPick,
  shown,
}: {
  period: Period;
  onPeriod: (period: Period) => void;
  bars: Bar[];
  picked?: Bar;
  onPick: (key?: string) => void;
  shown: readonly Drive[];
}) {
  const c = useColors();
  const { count, km, litres, elapsed, average } = totals(shown);
  const highest = Math.max(1, ...bars.map((bar) => bar.km));
  // As many labels as fit, counted back from the newest bar.
  const every = Math.ceil(bars.length / 7);
  return (
    <View style={{ gap: 12, marginTop: 8 }}>
      <View style={[styles.row, styles.periods, { backgroundColor: c.panel }]}>
        {periods.map(([key, label]) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityState={{ selected: period === key }}
            onPress={() => onPeriod(key)}
            style={[styles.period, period === key && { backgroundColor: c.accent }]}
          >
            <Txt kind="button" color={period === key ? c.onAccent : c.text} style={styles.label}>
              {t(label)}
            </Txt>
          </Pressable>
        ))}
      </View>
      <View style={[styles.panel, { backgroundColor: c.panel }]}>
        <View style={styles.between}>
          <View style={styles.flex}>
            <Txt kind="small" color={c.muted}>
              {picked
                ? picked.title
                : period === 'week'
                  ? t('Son 7 gün')
                  : period === 'month'
                    ? t('Son 30 gün')
                    : t('Tüm yolculuklar')}
            </Txt>
            <Txt color={c.text} style={styles.total}>
              {number(km, km < 100 ? 1 : 0)}
              <Txt color={c.muted}> km</Txt>
            </Txt>
          </View>
          {picked && (
            <Pressable
              accessibilityRole="button"
              onPress={() => onPick(undefined)}
              style={(p) => [styles.clear, { backgroundColor: c.bg }, pressed(p)]}
            >
              <Txt kind="button" color={c.accent} style={styles.label}>
                {t('Hepsini göster')}
              </Txt>
            </Pressable>
          )}
        </View>
        <View>
          <View style={[styles.chart, { borderBottomColor: c.line }]}>
            {bars.map((bar) => (
              <Pressable
                key={bar.key}
                accessibilityRole="button"
                accessibilityLabel={bar.title + ', ' + number(bar.km, 1) + ' km'}
                accessibilityState={{ selected: picked === bar, disabled: bar.km === 0 }}
                disabled={bar.km === 0}
                onPress={() => onPick(picked === bar ? undefined : bar.key)}
                style={styles.bar}
              >
                <View
                  style={{
                    width: '100%',
                    maxWidth: 24,
                    height: bar.km ? Math.max(4, (bar.km / highest) * CHART) : 0,
                    borderTopLeftRadius: 4,
                    borderTopRightRadius: 4,
                    backgroundColor: c.accent,
                    opacity: picked && picked !== bar ? 0.3 : 1,
                  }}
                />
              </Pressable>
            ))}
          </View>
          <View
            style={styles.row}
            accessible={false}
            importantForAccessibility="no-hide-descendants"
          >
            {bars.map((bar, i) => (
              <View key={bar.key} style={styles.tick}>
                {(bars.length - 1 - i) % every === 0 && (
                  <Text style={[styles.tickText, { color: c.muted }]}>{bar.label}</Text>
                )}
              </View>
            ))}
          </View>
        </View>
        <View style={styles.row}>
          {[
            [String(count), t(count === 1 ? 'yolculuk|tek' : 'yolculuk')],
            [count ? timeText(elapsed) : '–', t('süre')],
            [number(litres, 1) + ' L', t('yakıt')],
            [average === null ? '–' : number(average, 1), 'L/100 km'],
          ].map(([value, label], i) => (
            <View key={label} style={{ flex: [0.85, 1.3, 1, 1][i] }} accessible>
              <Txt kind="button" color={c.text} numberOfLines={1} adjustsFontSizeToFit>
                {value}
              </Txt>
              <Txt color={c.muted} style={styles.caption}>
                {label}
              </Txt>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

/** A made-up road, only to show what a trip will look like. */
const EXAMPLE = 'M26 118C70 126 74 84 112 82S150 112 186 96 206 40 252 42 296 62 326 30';

const steps = [
  ['Yola çık', 'Kayıt sürüşle birlikte kendiliğinden başlar, uygulamayı açman gerekmez.'],
  ['Park et', 'Yolculuk, durduktan birkaç dakika sonra bu sayfaya eklenir.'],
  ['Özetini gör', 'Mesafe, süre, tahmini yakıt ve gittiğin yolun çizimi hazır olur.'],
] as const;

/** What this page will show, how a trip gets here, and what is still missing for that. */
function NoTrips({
  tracking,
  onSettings,
  onReading,
}: {
  tracking?: 'on' | 'limited' | 'off';
  onSettings?: () => void;
  onReading?: () => void;
}) {
  const c = useColors();
  const blocked = tracking === 'off' || tracking === 'limited';
  return (
    <View style={styles.none}>
      <View style={[styles.example, { backgroundColor: c.panel }]}>
        <View accessible={false} importantForAccessibility="no-hide-descendants">
          <Svg width="100%" height={148} viewBox="0 0 352 148">
            <Path
              d={EXAMPLE}
              fill="none"
              stroke={c.accent}
              strokeOpacity={0.16}
              strokeWidth={14}
              strokeLinecap="round"
            />
            <Path
              d={EXAMPLE}
              fill="none"
              stroke={c.accent}
              strokeWidth={4}
              strokeLinecap="round"
              strokeDasharray="1 9"
            />
            <Circle cx={26} cy={118} r={7} fill={c.panel} stroke={c.accent} strokeWidth={4} />
            <Circle cx={326} cy={30} r={9} fill={c.accent} stroke={c.panel} strokeWidth={3} />
          </Svg>
        </View>
        <Txt kind="heading" color={c.text}>
          {t('İlk yolculuğun burada görünecek')}
        </Txt>
        {tracking && (
          <View style={[styles.row, styles.status]}>
            <View style={[styles.light, { backgroundColor: blocked ? c.amber : c.accent }]} />
            <Txt kind="small" color={blocked ? c.amber : c.muted} style={styles.flex}>
              {tracking === 'on'
                ? t('Takip açık, ilk sürüşünü bekliyor.')
                : tracking === 'off'
                  ? t('Takip kapalı, sürüşlerin kaydedilmiyor.')
                  : t('Konum izni sınırlı, sürüşlerin kaydedilmeyebilir.')}
            </Txt>
          </View>
        )}
        {blocked && onSettings && (
          <Pressable
            accessibilityRole="button"
            onPress={onSettings}
            style={(p) => [styles.action, { backgroundColor: c.accent }, pressed(p)]}
          >
            <Txt kind="button" color={c.onAccent} style={{ textAlign: 'center' }}>
              {tracking === 'off' ? t('Takibi ayarlardan aç') : t('Konum iznini düzelt')}
            </Txt>
          </Pressable>
        )}
      </View>
      <View style={styles.steps}>
        {steps.map(([title, text], i) => (
          <View key={title} accessible style={[styles.row, styles.step]}>
            <View style={[styles.number, { backgroundColor: c.panel }]}>
              <Txt kind="button" color={c.accent}>
                {i + 1}
              </Txt>
            </View>
            <View style={styles.flex}>
              <Txt kind="button" color={c.text}>
                {t(title)}
              </Txt>
              <Txt kind="small" color={c.muted}>
                {t(text)}
              </Txt>
            </View>
          </View>
        ))}
      </View>
      {onReading && (
        <Pressable
          accessibilityRole="button"
          onPress={onReading}
          style={(p) => [styles.row, styles.manual, { backgroundColor: c.panel }, pressed(p)]}
        >
          <View style={styles.flex}>
            <Txt kind="button" color={c.text}>
              {t('Kilometreyi elle gir')}
            </Txt>
            <Txt kind="small" color={c.muted}>
              {t('Kaydedilmeyen yol da yakıt tahminine katılır.')}
            </Txt>
          </View>
          <Txt kind="button" color={c.muted}>
            ›
          </Txt>
        </Pressable>
      )}
      <Txt kind="small" color={c.muted} style={{ textAlign: 'center' }}>
        {t('Gittiğin yollar telefonunda kalır.')}
      </Txt>
    </View>
  );
}

export function TripsScreen({
  onMove,
  onSettings,
  tracking,
  readRoute,
  waiting,
  trips,
  onSetExcluded,
  back,
  onReading,
}: {
  onSettings?: () => void;
  tracking?: 'on' | 'limited' | 'off';
  onMove?: (id: number) => void;
  readRoute?: ReadRoute;
  /** The trips that still need a car. Without it, none do. */
  waiting?: ReactNode;
  trips: readonly Drive[];
  onSetExcluded: (id: number, excluded: boolean) => void;
  /** Without it there is no arrow, as on a page of the tab bar. */
  back?: () => void;
  onReading?: () => void;
}) {
  const c = useColors();
  const [selectedId, setSelectedId] = useState<number | null>();
  const selected = selectedId === undefined ? undefined : trips.find((t) => t.id === selectedId);
  const now = useLocalDay();
  const [period, setPeriod] = useState<Period>(() => firstPeriod(trips, now));
  const [pickedKey, pick] = useState<string>();
  const bars = useMemo(() => periodBars(trips, period, now), [trips, period, now]);
  const picked = bars.find((bar) => bar.key === pickedKey);
  const shown = useMemo(() => {
    const { from, to } = picked ?? { from: bars[0].from, to: Infinity };
    return tripsWithin(trips, from, to);
  }, [trips, bars, picked]);
  const sections = useMemo(() => groupTrips(shown, now), [shown, now]);
  return (
    <>
      <SectionList
        sections={sections}
        keyExtractor={(trip) => String(trip.id)}
        stickySectionHeadersEnabled={false}
        style={{ flex: 1, backgroundColor: c.bg }}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <>
            <View style={[styles.row, back && styles.header]}>
              {back && (
                <Pressable
                  accessibilityLabel={t('Geri')}
                  accessibilityRole="button"
                  onPress={back}
                  style={(p) => [styles.circle, pressed(p)]}
                >
                  <Icon name="back" color={c.text} size={24} />
                </Pressable>
              )}
              <Txt accessibilityRole="header" color={c.text} style={styles.title}>
                {t('Yolculuklar')}
              </Txt>
            </View>
            {waiting && <View style={styles.waiting}>{waiting}</View>}
            {trips.length > 0 && (
              <Summary
                period={period}
                onPeriod={(next) => {
                  setPeriod(next);
                  pick(undefined);
                }}
                bars={bars}
                picked={picked}
                onPick={pick}
                shown={shown}
              />
            )}
          </>
        }
        ListEmptyComponent={
          trips.length > 0 ? (
            <Txt color={c.muted} style={{ textAlign: 'center', marginTop: 22 }}>
              {t('Bu dönemde yolculuk yok.')}
            </Txt>
          ) : waiting ? undefined : (
            <NoTrips tracking={tracking} onSettings={onSettings} onReading={onReading} />
          )
        }
        renderSectionHeader={({ section }) => (
          <View style={[styles.between, styles.section]}>
            <Txt accessibilityRole="header" kind="button" color={c.text} style={{ fontSize: 17 }}>
              {section.title}
            </Txt>
            {counted(section.data).length > 1 && (
              <Txt kind="small" color={c.muted}>
                {number(totals(section.data).km, 1)} km
              </Txt>
            )}
          </View>
        )}
        renderItem={({ item }) => (
          <TripRow trip={item} readRoute={readRoute} onOpen={(trip) => setSelectedId(trip.id)} />
        )}
      />
      {selected && (
        <TripDetailsScreen
          trip={selected}
          readRoute={readRoute}
          onMove={onMove}
          back={() => setSelectedId(undefined)}
          onExclude={(excluded) => {
            if (selected.id !== null) onSetExcluded(selected.id, excluded);
            setSelectedId(undefined);
          }}
        />
      )}
    </>
  );
}

export function TripDetailsScreen({
  onMove,
  readRoute,
  trip,
  back,
  onExclude,
}: {
  trip: Drive;
  back: () => void;
  onMove?: (id: number) => void;
  readRoute?: ReadRoute;
  onExclude: (excluded: boolean) => void;
}) {
  const c = useColors();
  const width = Math.min(useWindowDimensions().width, 500) - 44;
  const route = useMemo(() => readRoute?.(trip) ?? noRoute, [readRoute, trip]);
  const end = route[route.length - 1];
  const overnight = date(trip.startedAt) !== date(trip.endedAt);
  return (
    <Modal transparent animationType="fade" onRequestClose={back}>
      {/* Kept as a view, so that the sheet's VoiceOver modality doesn't hide the popup. */}
      <View collapsable={false} style={styles.overlay}>
        <Pressable accessible={false} onPress={back} style={StyleSheet.absoluteFill} />
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={back}
          style={[styles.sheet, { backgroundColor: c.panel }]}
        >
          <View style={styles.between}>
            <Txt kind="heading" color={c.text} accessibilityRole="header">
              {trip.excluded ? t('Başka araç') : road(trip)}
            </Txt>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Kapat')}
              onPress={back}
              style={(p) => [styles.circle, pressed(p)]}
            >
              <Txt color={c.text} style={styles.close}>
                ×
              </Txt>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.sheetBody}>
            <Txt color={c.muted}>
              {overnight
                ? [trip.startedAt, trip.endedAt].map((ms) => date(ms) + ', ' + clock(ms)).join('\n')
                : date(trip.startedAt) + ', ' + tripTimes(trip)}
            </Txt>
            {routeLine(route, width, 190, 26) && (
              <View
                accessible
                accessibilityRole="image"
                accessibilityLabel={t('Gidilen yolun çizimi')}
                style={[styles.map, { backgroundColor: c.bg }]}
              >
                <RouteDrawing
                  points={route}
                  width={width}
                  height={190}
                  color={trip.excluded ? c.muted : c.accent}
                  large
                />
                <Txt kind="small" color={c.muted} style={styles.legend}>
                  ○ {t('Başlangıç')} ● {t('Varış')}
                </Txt>
              </View>
            )}
            <View style={styles.facts}>
              {[
                [t('Mesafe'), number(trip.distanceKm, 1) + ' km'],
                [t('Süre'), duration(trip)],
                [t('Ortalama hız'), number(trip.averageMovingKmh) + ' ' + t('km/sa')],
                [t('Tahmini yakıt'), number(trip.fuelLitres, 2) + ' L'],
              ].map(([label, value]) => (
                <View key={label} accessible style={[styles.fact, { backgroundColor: c.bg }]}>
                  <Txt color={c.muted} kind="small">
                    {label}
                  </Txt>
                  <Txt color={c.text} kind="heading">
                    {value}
                  </Txt>
                </View>
              ))}
            </View>
            {trip.excluded && (
              <Txt color={c.muted} accessibilityRole="alert">
                {t('Bu yolculuk yakıt hesabına dahil edilmiyor.')}
              </Txt>
            )}
            {end && trip.id !== null && (
              <Pressable
                accessibilityRole="button"
                accessibilityHint={t('Bitiş konumunu Apple Haritalar’da gösterir')}
                style={(p) => [styles.action, { backgroundColor: c.accent }, pressed(p)]}
                onPress={() =>
                  openMap(
                    `https://maps.apple.com/?ll=${end.latitude},${end.longitude}&q=${encodeURIComponent(t('Yolculuğun bitişi'))}`,
                  )
                }
              >
                <Txt color={c.onAccent} kind="button" style={{ textAlign: 'center' }}>
                  {t('Vardığın yeri haritada aç')}
                </Txt>
              </Pressable>
            )}
            {onMove && trip.id !== null && (
              <Pressable
                accessibilityRole="button"
                style={styles.action}
                onPress={() => {
                  if (trip.id !== null) onMove(trip.id);
                }}
              >
                <Txt color={c.accent} kind="button">
                  {t('Başka aracıma taşı ›')}
                </Txt>
              </Pressable>
            )}
            {trip.id === null ? (
              <Txt color={c.muted}>
                {t('Yolculuk sürüyor. Başka araçtaysan bittiğinde buradan işaretleyebilirsin.')}
              </Txt>
            ) : (
              <Pressable
                accessibilityRole="button"
                onPress={() => onExclude(!trip.excluded)}
                style={(p) => [styles.action, { backgroundColor: c.bg }, pressed(p)]}
              >
                <Txt kind="button" color={c.text} style={{ textAlign: 'center', flexShrink: 1 }}>
                  {trip.excluded ? t('Bu benim aracım') : t('Bu benim aracım değil')}
                </Txt>
              </Pressable>
            )}
          </ScrollView>
        </View>
      </View>
      <PopupHost />
    </Modal>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 38 },
  header: { marginLeft: -10, gap: 6 },
  title: { fontSize: 26, lineHeight: 44, fontWeight: '700' },
  section: { marginTop: 22, marginBottom: 8 },
  distance: { maxWidth: '45%', alignItems: 'flex-end' },
  km: { fontSize: 18, textAlign: 'right' },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  periods: { borderRadius: 24, padding: 4 },
  period: {
    flex: 1,
    minHeight: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { fontSize: 15 },
  total: { fontSize: 34, lineHeight: 42, fontWeight: '700', fontVariant: ['tabular-nums'] },
  clear: { minHeight: 44, borderRadius: 22, paddingHorizontal: 14, justifyContent: 'center' },
  chart: { height: CHART + 4, flexDirection: 'row', borderBottomWidth: 1 },
  bar: {
    flex: 1,
    height: '100%',
    paddingHorizontal: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  tick: { flex: 1, alignItems: 'center', height: 20, overflow: 'visible' },
  tickText: { fontSize: 12, lineHeight: 20, width: 36, textAlign: 'center' },
  caption: { fontSize: 12, lineHeight: 17 },
  legend: { fontSize: 12, textAlign: 'center', paddingBottom: 10 },
  map: { borderRadius: 22, overflow: 'hidden' },
  item: { padding: 10, paddingRight: 14, gap: 12, borderRadius: 20, marginBottom: 8 },
  waiting: { marginTop: 12, marginBottom: 12 },
  none: { gap: 20, marginTop: 12 },
  example: { borderRadius: 22, padding: 18, gap: 10 },
  status: { gap: 9 },
  light: { width: 8, height: 8, borderRadius: 4 },
  steps: { gap: 16, paddingHorizontal: 4 },
  step: { alignItems: 'flex-start', gap: 14 },
  number: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  manual: { borderRadius: 20, paddingVertical: 12, paddingHorizontal: 18, gap: 12 },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#00000066' },
  sheet: {
    maxHeight: '90%',
    paddingTop: 14,
    paddingHorizontal: 22,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
  },
  sheetBody: { gap: 16, paddingBottom: 40 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  fact: {
    flexGrow: 1,
    flexBasis: '45%',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  close: { fontSize: 27, lineHeight: 32 },
  action: { borderRadius: 27, minHeight: 54, justifyContent: 'center', padding: 12 },
  panel: { padding: 18, gap: 14, borderRadius: 22 },
  body: { fontSize: 16, lineHeight: 23 },
  small: { fontSize: 14, lineHeight: 20 },
  heading: { fontSize: 20, fontWeight: '700', flexShrink: 1 },
  button: { fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  circle: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
});
