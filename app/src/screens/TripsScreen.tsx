import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { ReadRoute } from '../fuel/historySource';
import { selected as ticked } from '../haptics';
import { t } from '../i18n';
import type { Position } from '../tracking/trip';
import { useColors } from './colors';
import { DayStrip } from './DayStrip';
import { DayTimeline } from './DayTimeline';
import { Icon } from './MainScreen';
import { NoTrips } from './NoTrips';
import { TripDetails } from './TripDetails';
import { TripMap } from './TripMap';
import { pressed, Txt } from './tripParts';
import { lastDays, number, timeText, totals, tripDays, type Day, type Drive } from './trips';
import { useLocalDay } from './useLocalDay';

/** The map goes on behind the clock, by at least the height of any iPhone's status bar. */
const BEHIND_CLOCK = 62;
/** How far the page's rounded top lies over the map. */
const OVER = 28;

const noRoute: Position[] = [];

/** What was driven on the chosen day. */
function DayTitle({ day }: { day: Day }) {
  const c = useColors();
  const { count, km, litres, elapsed } = totals(day.trips);
  return (
    <View accessible accessibilityRole="header" style={s.head}>
      <View style={s.between}>
        <Txt color={c.text} style={[s.title, s.flex]}>
          {day.title}
        </Txt>
        <Txt color={c.text} style={s.title}>
          {number(km, 1)}
          <Txt kind="button" color={c.muted}>
            {' km'}
          </Txt>
        </Txt>
      </View>
      <Txt color={c.muted}>
        {[
          `${count} ${t(count === 1 ? 'yolculuk|tek' : 'yolculuk')}`,
          ...(count ? [timeText(elapsed), number(litres, 1) + ' L'] : []),
        ].join(' · ')}
      </Txt>
    </View>
  );
}

/** The last 7 and 30 days and everything, below each other. */
function Totals({ trips, now }: { trips: readonly Drive[]; now: number }) {
  const c = useColors();
  const rows = [
    [t('Son 7 gün'), totals(lastDays(trips, 7, now))],
    [t('Son 30 gün'), totals(lastDays(trips, 30, now))],
    [t('Tüm yolculuklar'), totals(trips)],
  ] as const;
  return (
    <View style={[s.card, { backgroundColor: c.panel }]}>
      {rows.map(([label, { km, litres, average }], i) => (
        <View
          key={label}
          accessible
          style={[s.sum, i > 0 && { borderTopWidth: 1, borderTopColor: c.line }]}
        >
          <Txt color={c.text} style={s.flex}>
            {label}
          </Txt>
          <View style={{ alignItems: 'flex-end' }}>
            <Txt kind="button" color={c.text} style={{ fontSize: 17 }}>
              {number(km, km < 100 ? 1 : 0)} km
            </Txt>
            <Txt kind="small" color={c.muted}>
              {number(litres, 1)} L{average !== null && ` · ${number(average, 1)} L/100 km`}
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
  const { width, height } = useWindowDimensions();
  const now = useLocalDay();
  const days = useMemo(() => tripDays(trips, now), [trips, now]);
  const [chosen, choose] = useState<string>();
  // Until the driver chooses, it is the last day with a trip, so a new trip shows at once.
  const day =
    days.find(({ key, trips }) => key === chosen && trips.length) ??
    days.find(({ trips }) => trips.length);
  const [openId, open] = useState<number | null>();
  const opened = openId === undefined ? undefined : trips.find(({ id }) => id === openId);
  const routes = useMemo(
    () => new Map(day?.trips.map((trip) => [trip.id, readRoute?.(trip) ?? noRoute])),
    [day, readRoute],
  );
  const routeOf = useCallback((trip: Drive) => routes.get(trip.id) ?? noRoute, [routes]);
  const roads = useMemo(
    () => day?.trips.map((trip) => ({ points: routeOf(trip), muted: trip.excluded })) ?? [],
    [day, routeOf],
  );
  const drawn = roads.some(({ points }) => points.length > 1);
  const mapHeight = Math.round(Math.min(360, height * 0.38));
  // Once the map is gone, the page would run on behind the clock.
  const [away, setAway] = useState(false);
  const arrow = back && (
    <Pressable
      accessibilityLabel={t('Geri')}
      accessibilityRole="button"
      onPress={back}
      style={(p) => [s.back, { backgroundColor: c.panel }, pressed(p)]}
    >
      <Icon name="back" color={c.text} size={24} />
    </Pressable>
  );
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        style={{ flex: 1, overflow: day ? 'visible' : 'scroll' }}
        contentContainerStyle={{ paddingBottom: 38 }}
        onScroll={(e) => setAway(e.nativeEvent.contentOffset.y > mapHeight - OVER)}
        scrollEventThrottle={32}
      >
        {day ? (
          <View style={{ height: mapHeight }}>
            <TripMap
              still
              routes={roads}
              width={width}
              height={mapHeight + BEHIND_CLOCK}
              edges={{ top: BEHIND_CLOCK + 24, right: 34, bottom: OVER + 30, left: 34 }}
              style={{ position: 'absolute', left: 0, top: -BEHIND_CLOCK }}
            />
            {arrow}
            {!drawn && (
              <View style={[s.noRoad, { backgroundColor: c.panel }]}>
                <Txt kind="small" color={c.text}>
                  {t('Bu günün yol kaydı yok.')}
                </Txt>
              </View>
            )}
          </View>
        ) : (
          <View style={s.plain}>
            {arrow}
            <Txt accessibilityRole="header" color={c.text} style={s.title}>
              {t('Yolculuklar')}
            </Txt>
          </View>
        )}
        <View style={[s.sheet, day && [s.overMap, { backgroundColor: c.bg }]]}>
          {waiting && <View style={{ paddingBottom: 10 }}>{waiting}</View>}
          {day ? (
            <>
              <DayTitle day={day} />
              <DayStrip
                days={days}
                chosen={day.key}
                onChoose={(key) => {
                  ticked();
                  choose(key);
                }}
              />
              <DayTimeline trips={day.trips} routeOf={routeOf} onOpen={({ id }) => open(id)} />
              <Totals trips={trips} now={now} />
              <Txt kind="small" color={c.muted} style={s.note}>
                {t('Yolculukların telefonunda kayıtlıdır. Haritayı Apple gönderir.')}
              </Txt>
            </>
          ) : (
            !waiting && (
              <NoTrips tracking={tracking} onSettings={onSettings} onReading={onReading} />
            )
          )}
        </View>
      </ScrollView>
      {day && away && (
        <View pointerEvents="none" style={[s.behindClock, { backgroundColor: c.bg }]} />
      )}
      {opened && (
        <TripDetails
          trip={opened}
          readRoute={readRoute}
          onMove={onMove}
          back={() => open(undefined)}
          onExclude={(excluded) => {
            if (opened.id !== null) onSetExcluded(opened.id, excluded);
            open(undefined);
          }}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  between: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 16,
    marginTop: 8,
  },
  noRoad: {
    position: 'absolute',
    alignSelf: 'center',
    top: '40%',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  plain: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 14 },
  sheet: { paddingHorizontal: 22, gap: 14 },
  overMap: {
    marginTop: -OVER,
    paddingTop: 20,
    borderTopLeftRadius: OVER,
    borderTopRightRadius: OVER,
  },
  head: { gap: 2 },
  title: { fontSize: 26, lineHeight: 34, fontWeight: '700', fontVariant: ['tabular-nums'] },
  card: { borderRadius: 22, paddingHorizontal: 18, paddingVertical: 4 },
  sum: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  note: { textAlign: 'center', marginTop: 4 },
  behindClock: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: -2 * BEHIND_CLOCK,
    height: 2 * BEHIND_CLOCK,
  },
});
