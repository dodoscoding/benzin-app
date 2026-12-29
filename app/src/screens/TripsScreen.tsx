import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import type { ReadRoute } from '../fuel/historySource';
import { selected as ticked } from '../haptics';
import { t, type Text as Words } from '../i18n';
import type { Position } from '../tracking/trip';
import { useColors } from './colors';
import { Icon } from './MainScreen';
import { NoTrips } from './NoTrips';
import { routeLine } from './route';
import { TripDetails } from './TripDetails';
import { pressed, ROUTE_PAD, RouteDrawing, Txt } from './tripParts';
import {
  counted,
  date,
  duration,
  firstPeriod,
  groupTrips,
  labelledBar,
  number,
  periodBars,
  road,
  timeText,
  totals,
  tripsWithin,
  tripTimes,
  type Bar,
  type Drive,
  type Period,
} from './trips';
import { TripsHero, useRoad } from './TripsHero';
import { useLocalDay } from './useLocalDay';

const THUMB = 64;
const noRoute: Position[] = [];

/** A trip in the card of its day. */
function TripRow({
  trip,
  first,
  last,
  readRoute,
  onOpen,
}: {
  trip: Drive;
  first: boolean;
  last: boolean;
  readRoute?: ReadRoute;
  onOpen: (trip: Drive) => void;
}) {
  const c = useColors();
  const distance = number(trip.distanceKm, 1);
  const fuel = number(trip.fuelLitres, 1) + ' L';
  const label = trip.excluded ? t('Başka araç') : road(trip);
  const times = tripTimes(trip);
  const route = useMemo(() => readRoute?.(trip) ?? noRoute, [readRoute, trip]);
  const color = trip.excluded ? c.muted : c.accent;
  const text = trip.excluded ? c.muted : c.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        label,
        date(trip.startedAt),
        times,
        distance + ' km',
        duration(trip),
        trip.excluded ? t('yakıt hesabı dışında') : fuel,
      ].join(', ')}
      accessibilityHint={t('Yolculuk ayrıntılarını açar')}
      onPress={() => onOpen(trip)}
      style={(p) => [
        s.trip,
        { backgroundColor: c.panel },
        first && s.firstTrip,
        last && s.lastTrip,
        pressed(p),
      ]}
    >
      <View style={[s.thumb, { backgroundColor: c.bg }]}>
        {routeLine(route, THUMB, THUMB, ROUTE_PAD.small) ? (
          <RouteDrawing points={route} width={THUMB} height={THUMB} color={color} ground={c.bg} />
        ) : (
          <Icon name="route" color={color} size={26} />
        )}
      </View>
      <View style={[s.tripText, !last && { borderBottomColor: c.line, borderBottomWidth: 1 }]}>
        <View style={s.flex}>
          <Txt kind="button" color={text}>
            {times}
          </Txt>
          <Txt kind="small" color={c.muted}>
            {label} · {duration(trip)}
          </Txt>
        </View>
        <View style={s.distance}>
          <Txt
            kind="button"
            color={text}
            style={[s.km, trip.excluded && { textDecorationLine: 'line-through' }]}
          >
            {distance}
            <Txt kind="small" color={c.muted}>
              {' km'}
            </Txt>
          </Txt>
          {!trip.excluded && (
            <Txt kind="small" color={c.muted}>
              {fuel}
            </Txt>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const periods: [Period, Words, Words][] = [
  ['week', '7 gün', 'Son 7 gün'],
  ['month', '30 gün', 'Son 30 gün'],
  ['all', 'Tümü', 'Tüm yolculuklar'],
];

function PeriodChoice({
  period,
  onPeriod,
}: {
  period: Period;
  onPeriod: (period: Period) => void;
}) {
  const c = useColors();
  return (
    <View style={[s.periods, { backgroundColor: c.panel }]}>
      {periods.map(([key, label]) => (
        <Pressable
          key={key}
          accessibilityRole="button"
          accessibilityState={{ selected: period === key }}
          onPress={() => onPeriod(key)}
          style={[s.period, period === key && { backgroundColor: c.accent }]}
        >
          <Txt kind="button" color={period === key ? c.onAccent : c.text} style={{ fontSize: 15 }}>
            {t(label)}
          </Txt>
        </Pressable>
      ))}
    </View>
  );
}

const CHART = 104;
/** Room above the bars for the distance of one of them. */
const ABOVE = 24;

/** A bar for each day or month. One can be tapped to see only its trips. */
function Chart({
  bars,
  picked,
  onPick,
}: {
  bars: Bar[];
  picked?: Bar;
  onPick: (key?: string) => void;
}) {
  const c = useColors();
  const highest = Math.max(1, ...bars.map((bar) => bar.km));
  const named = picked ?? labelledBar(bars);
  // As many labels as fit, counted back from the newest bar.
  const every = Math.ceil(bars.length / 7);
  const wide = bars.length <= 12;
  const radius = wide ? 8 : 4;
  return (
    <View>
      <View style={s.chart}>
        {bars.map((bar) => {
          const height = bar.km ? Math.max(radius * 2, (bar.km / highest) * CHART) : 0;
          return (
            <Pressable
              key={bar.key}
              accessibilityRole="button"
              accessibilityLabel={bar.title + ', ' + number(bar.km, 1) + ' km'}
              accessibilityState={{
                selected: picked === bar,
                disabled: bar.km === 0,
              }}
              disabled={bar.km === 0}
              onPress={() => onPick(picked === bar ? undefined : bar.key)}
              style={s.bar}
            >
              {bar === named && (
                <View style={[s.barValue, { bottom: height + 3 }]}>
                  <Text maxFontSizeMultiplier={1.3} style={[s.barText, { color: c.text }]}>
                    {number(bar.km)}
                  </Text>
                </View>
              )}
              <View
                style={{
                  width: wide ? 28 : '70%',
                  height: CHART,
                  borderRadius: radius,
                  backgroundColor: c.bg,
                  justifyContent: 'flex-end',
                }}
              >
                <View
                  style={{
                    height,
                    borderRadius: radius,
                    backgroundColor: c.accent,
                    opacity: picked && picked !== bar ? 0.35 : 1,
                  }}
                />
              </View>
            </Pressable>
          );
        })}
      </View>
      <View style={s.row} accessible={false} importantForAccessibility="no-hide-descendants">
        {bars.map((bar, i) => (
          <View key={bar.key} style={s.tick}>
            {(bars.length - 1 - i) % every === 0 && (
              <Text
                maxFontSizeMultiplier={1.3}
                style={[
                  s.tickText,
                  { color: c.muted },
                  bar === picked && { color: c.accent, fontWeight: '700' },
                ]}
              >
                {bar.label}
              </Text>
            )}
          </View>
        ))}
      </View>
    </View>
  );
}

/** The fuel of the shown trips, below the chart. */
function FuelUsed({ litres, average }: { litres: number; average: number | null }) {
  const c = useColors();
  return (
    <View style={[s.fuel, { borderTopColor: c.line }]}>
      {(
        [
          ['pump', t('Tahmini yakıt'), number(litres, 1), 'L'],
          ['meter', t('Ortalama|yakıt'), average === null ? '–' : number(average, 1), 'L/100 km'],
        ] as const
      ).map(([icon, label, value, unit]) => (
        <View key={icon} accessible style={s.used}>
          <Icon name={icon} color={c.accent} size={22} />
          <View style={{ flexShrink: 1 }}>
            <Txt kind="small" color={c.muted} style={s.caption}>
              {label}
            </Txt>
            <Txt kind="button" color={c.text}>
              {value}
              <Txt kind="small" color={c.muted}>
                {' ' + unit}
              </Txt>
            </Txt>
          </View>
        </View>
      ))}
    </View>
  );
}

export function TripsScreen({
  onMove,
  onSettings,
  tracking,
  readRoute,
  trips,
  onSetExcluded,
  back,
  onReading,
  waiting,
}: {
  onSettings?: () => void;
  tracking?: 'on' | 'limited' | 'off';
  onMove?: (id: number) => void;
  readRoute?: ReadRoute;
  trips: readonly Drive[];
  onSetExcluded: (id: number, excluded: boolean) => void;
  /** Without it there is no arrow, as on a page of the tab bar. */
  back?: () => void;
  onReading?: () => void;
  /** Trips that belong to no car yet. With them the page doesn't say that nothing was recorded. */
  waiting?: ReactNode;
}) {
  const c = useColors();
  const scene = useRoad();
  const [selectedId, setSelectedId] = useState<number | null>();
  const selected = selectedId === undefined ? undefined : trips.find((t) => t.id === selectedId);
  const now = useLocalDay();
  const [period, setPeriod] = useState<Period>(() => firstPeriod(trips, now));
  const [pickedKey, setPicked] = useState<string>();
  const pick = (key?: string) => {
    ticked();
    setPicked(key);
  };
  const bars = useMemo(() => periodBars(trips, period, now), [trips, period, now]);
  const picked = bars.find((bar) => bar.key === pickedKey);
  const shown = useMemo(() => {
    const { from, to } = picked ?? { from: bars[0].from, to: Infinity };
    return tripsWithin(trips, from, to);
  }, [trips, bars, picked]);
  const sections = useMemo(() => groupTrips(shown, now), [shown, now]);
  const { count, km, litres, elapsed, average } = totals(shown);
  const any = trips.length > 0;
  // Once the road is gone, the trips would run on behind the clock.
  const [heroHeight, setHeroHeight] = useState(Infinity);
  const [away, setAway] = useState(false);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={scene && !away ? 'light' : 'auto'} />
      <SectionList
        sections={sections}
        keyExtractor={(trip) => String(trip.id)}
        stickySectionHeadersEnabled={false}
        showsVerticalScrollIndicator={false}
        // The sky goes on behind the status bar.
        style={{ flex: 1, overflow: scene ? 'visible' : 'scroll' }}
        contentContainerStyle={{ paddingBottom: 38 }}
        onScroll={(e) => setAway(e.nativeEvent.contentOffset.y > heroHeight)}
        scrollEventThrottle={32}
        ListHeaderComponent={
          <TripsHero
            road={scene}
            back={back}
            onHeight={setHeroHeight}
            onAll={picked && (() => pick(undefined))}
            {...(any && {
              label: picked?.title ?? t(periods.find(([key]) => key === period)![2]),
              value: number(km, km < 100 ? 1 : 0),
              facts:
                `${count} ${t(count === 1 ? 'yolculuk|tek' : 'yolculuk')}` +
                (count ? ' · ' + timeText(elapsed) : ''),
            })}
          >
            {waiting && <View style={{ paddingBottom: 12 }}>{waiting}</View>}
            {!any && !waiting && (
              <NoTrips tracking={tracking} onSettings={onSettings} onReading={onReading} />
            )}
            {any && (
              <>
                <PeriodChoice
                  period={period}
                  onPeriod={(next) => {
                    if (next === period) return;
                    setPeriod(next);
                    pick(undefined);
                  }}
                />
                <View style={[s.panel, { backgroundColor: c.panel }]}>
                  <Chart bars={bars} picked={picked} onPick={pick} />
                  <FuelUsed litres={litres} average={average} />
                </View>
              </>
            )}
          </TripsHero>
        }
        ListEmptyComponent={
          any ? (
            <Txt color={c.muted} style={{ textAlign: 'center', marginTop: 22 }}>
              {t('Bu dönemde yolculuk yok.')}
            </Txt>
          ) : undefined
        }
        renderSectionHeader={({ section }) => (
          <View style={s.section}>
            <Txt accessibilityRole="header" kind="button" color={c.text} style={s.day}>
              {section.title}
            </Txt>
            {counted(section.data).length > 1 && (
              <Txt kind="small" color={c.muted}>
                {number(totals(section.data).km, 1)} km
              </Txt>
            )}
          </View>
        )}
        renderItem={({ item, index, section }) => (
          <TripRow
            trip={item}
            first={index === 0}
            last={index === section.data.length - 1}
            readRoute={readRoute}
            onOpen={(trip) => setSelectedId(trip.id)}
          />
        )}
      />
      {scene && away && (
        <View pointerEvents="none" style={[s.behindClock, { backgroundColor: c.bg }]} />
      )}
      {selected && (
        <TripDetails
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
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  behindClock: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: -120,
    height: 120,
  },
  periods: { flexDirection: 'row', borderRadius: 24, padding: 4 },
  period: {
    flex: 1,
    minHeight: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panel: { borderRadius: 22, padding: 18, paddingTop: 14, gap: 12 },
  chart: { height: CHART + ABOVE, flexDirection: 'row' },
  bar: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  // Wider than its bar, which may be thin.
  barValue: { position: 'absolute', left: '50%', width: 60, marginLeft: -30, zIndex: 1 },
  barText: {
    textAlign: 'center',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  tick: {
    flex: 1,
    alignItems: 'center',
    height: 24,
    justifyContent: 'flex-end',
  },
  tickText: { fontSize: 12, lineHeight: 18, width: 40, textAlign: 'center' },
  caption: { fontSize: 13, lineHeight: 18 },
  fuel: { flexDirection: 'row', gap: 12, borderTopWidth: 1, paddingTop: 14 },
  used: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 11 },
  section: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 24,
    marginBottom: 8,
    marginHorizontal: 26,
  },
  day: { fontSize: 17 },
  trip: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 22,
    paddingLeft: 12,
  },
  firstTrip: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingTop: 4,
  },
  lastTrip: {
    borderBottomLeftRadius: 22,
    borderBottomRightRadius: 22,
    paddingBottom: 4,
  },
  thumb: {
    width: THUMB,
    height: THUMB,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginVertical: 8,
  },
  tripText: {
    flex: 1,
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginLeft: 14,
    paddingRight: 16,
  },
  distance: { maxWidth: '45%', alignItems: 'flex-end' },
  km: { fontSize: 20, lineHeight: 26, fontWeight: '700', textAlign: 'right' },
});
