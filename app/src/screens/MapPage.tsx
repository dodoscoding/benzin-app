import { useMemo, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import {
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import type { ReadRoute } from '../fuel/historySource';
import { selected as ticked } from '../haptics';
import { percentText, t } from '../i18n';
import { openMap } from '../popup/links';
import { PopupHost } from '../popup/PopupHost';
import { useColors } from './colors';
import { Icon } from './MainScreen';
import { wayName } from './places';
import { googleMapsUrl } from './route';
import { speeds, speedShares } from './speed';
import { TripMap } from './TripMap';
import { pressed, Txt } from './tripParts';
import { clock, dayName, number, road, sameDay, timeText, totals, type Drive } from './trips';

/** What is over the map at the top, with the clock. */
const TOP = 130;
const SIDE = 40;

/** How much of the way was driven at which speed. It also explains the colours on the map. */
function SpeedBar({ shares }: { shares: readonly number[] }) {
  const c = useColors();
  return (
    <View style={{ gap: 8 }}>
      <View style={s.bar}>
        {shares.map(
          (share, i) =>
            share > 0 && <View key={i} style={{ flex: share, backgroundColor: speeds[i].color }} />,
        )}
      </View>
      <View style={s.legend}>
        {speeds.map(({ from, color }, i) => (
          <View
            key={from}
            accessible
            accessibilityLabel={`${from}${i < speeds.length - 1 ? '–' + speeds[i + 1].from : '+'} ${t('km/sa')}, ${percentText(Math.round(shares[i] * 100))}`}
            style={s.speed}
          >
            <View style={[s.dot, { backgroundColor: color }]} />
            <Txt kind="small" color={c.muted} maxFontSizeMultiplier={1.2} style={s.small}>
              {i < speeds.length - 1 ? `${from}–${speeds[i + 1].from}` : `${from}+`}
            </Txt>
          </View>
        ))}
        <Txt kind="small" color={c.muted} maxFontSizeMultiplier={1.2} style={s.small}>
          {t('km/sa')}
        </Txt>
      </View>
    </View>
  );
}

/** A trip on a map as large as the screen, to move around on, with the other roads of its day. */
export function MapPage({
  trip,
  trips,
  readRoute,
  back,
  details,
}: {
  trip: Drive;
  trips: readonly Drive[];
  readRoute?: ReadRoute;
  back: () => void;
  /** The details of a trip, over the map. */
  details: (trip: Drive, close: () => void) => ReactNode;
}) {
  const c = useColors();
  const { width, height } = useWindowDimensions();
  const day = useMemo(
    () =>
      sameDay(trips, trip)
        .map((drive) => ({ drive, points: readRoute?.(drive) ?? [] }))
        .filter(({ points }) => points.length > 1),
    [trips, trip, readRoute],
  );
  /** Null is the whole day. The trip in progress has no id, so trips are told apart by their start. */
  const [chosen, choose] = useState<number | null>(trip.startedAt);
  const [reading, setReading] = useState(false);
  const [satellite, setSatellite] = useState(false);
  const [focus, setFocus] = useState(0);
  const chipRow = useRef<ComponentRef<typeof ScrollView>>(null);
  const [panel, setPanel] = useState(250);
  const one = day.find(({ drive }) => drive.startedAt === chosen);
  const roads = useMemo(
    () =>
      day.map(({ drive, points }) => ({
        points,
        muted: drive.excluded,
        aside: chosen !== null && drive.startedAt !== chosen,
        bySpeed: drive.startedAt === chosen,
      })),
    [day, chosen],
  );
  const shares = useMemo(() => one && speedShares(one.points), [one]);
  const google = one && one.drive.id !== null ? googleMapsUrl(one.points) : null;
  const sum = totals(day.map(({ drive }) => drive));
  const facts = one
    ? [one.drive.distanceKm, one.drive.endedAt - one.drive.startedAt, one.drive.fuelLitres]
    : [sum.km, sum.elapsed, sum.litres];
  const round = (p: { pressed: boolean }) => [s.round, { backgroundColor: c.panel }, pressed(p)];
  const chips = [
    { key: null, label: t('Bütün gün') },
    ...day.map(({ drive, points }) => ({
      key: drive.startedAt,
      label: `${clock(drive.startedAt)} ${wayName(points, drive) ?? road(drive)}`,
    })),
  ];
  return (
    <Modal animationType="slide" onRequestClose={back}>
      <View style={{ flex: 1, backgroundColor: c.bg }}>
        <TripMap
          routes={roads}
          width={width}
          height={height}
          edges={{ top: TOP, right: SIDE + 20, bottom: panel + 34, left: SIDE }}
          covered={panel}
          satellite={satellite}
          focus={focus}
          style={StyleSheet.absoluteFill}
        />
        <SafeAreaView pointerEvents="box-none" style={{ flex: 1 }}>
          <View pointerEvents="box-none" style={s.top}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Haritayı kapat')}
              onPress={back}
              style={round}
            >
              <Icon name="close" color={c.text} size={22} />
            </Pressable>
            <View pointerEvents="box-none" style={{ gap: 10 }}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Uydu görünümü')}
                accessibilityState={{ selected: satellite }}
                onPress={() => {
                  ticked();
                  setSatellite(!satellite);
                }}
                style={(p) => [round(p), satellite && { backgroundColor: c.accent }]}
              >
                <Icon name="layers" color={satellite ? c.onAccent : c.text} size={23} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Yolu ortala')}
                onPress={() => setFocus(focus + 1)}
                style={round}
              >
                <Icon name="target" color={c.text} size={23} />
              </Pressable>
            </View>
          </View>
        </SafeAreaView>
        <View
          onLayout={(e) => setPanel(Math.round(e.nativeEvent.layout.height))}
          style={[s.panel, { backgroundColor: c.bg }]}
        >
          {day.length > 1 && (
            <ScrollView
              ref={chipRow}
              horizontal
              showsHorizontalScrollIndicator={false}
              style={s.chips}
              contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}
            >
              {chips.map(({ key, label }) => {
                const on = key === chosen;
                return (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityState={{ selected: on }}
                    // Brings the trip that the map opens with into sight.
                    onLayout={({ nativeEvent: { layout } }) =>
                      on && chipRow.current?.scrollTo({ x: layout.x - 20, animated: false })
                    }
                    onPress={() => {
                      ticked();
                      choose(key);
                    }}
                    style={(p) => [
                      s.chip,
                      { backgroundColor: on ? c.accent : c.panel },
                      pressed(p),
                    ]}
                  >
                    <Txt kind="button" color={on ? c.onAccent : c.text} style={s.small}>
                      {label}
                    </Txt>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
          <View style={s.heading}>
            <View style={{ flex: 1 }}>
              <Txt kind="heading" color={c.text} accessibilityRole="header">
                {one ? (wayName(one.points, one.drive) ?? road(one.drive)) : t('Bütün gün')}
              </Txt>
              <Txt kind="small" color={c.muted}>
                {dayName(trip)}
                {one &&
                  `, ${clock(one.drive.startedAt)}${one.drive.id === null ? '' : ' – ' + clock(one.drive.endedAt)}`}
                {one?.drive.excluded &&
                  `, ${one.drive.unknown ? t('Belirsiz') : t('Başka araç')}`}
              </Txt>
            </View>
            {one && (
              <Pressable
                accessibilityRole="button"
                onPress={() => setReading(true)}
                style={(p) => [s.chip, { backgroundColor: c.panel }, pressed(p)]}
              >
                <Txt kind="button" color={c.accent} style={s.small}>
                  {t('Ayrıntılar')}
                </Txt>
              </Pressable>
            )}
          </View>
          <View style={s.facts}>
            {[
              [number(facts[0], 1), 'km'],
              [timeText(facts[1]), t('süre')],
              [number(facts[2], 1), t('litre')],
            ].map(([value, unit]) => (
              <View key={unit} accessible style={{ flex: unit === t('süre') ? 1.4 : 1 }}>
                <Txt
                  kind="heading"
                  color={c.text}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={s.value}
                >
                  {value}
                </Txt>
                <Txt kind="small" color={c.muted}>
                  {unit}
                </Txt>
              </View>
            ))}
            {google && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Google Maps’te aç')}
                accessibilityHint={t('Bu yolu Google Maps’e gönderir')}
                onPress={() => openMap(google)}
                style={round}
              >
                <Icon name="navigate" color={c.accent} size={22} />
              </Pressable>
            )}
          </View>
          {shares && <SpeedBar shares={shares} />}
        </View>
      </View>
      {reading && one && details(one.drive, () => setReading(false))}
      <PopupHost />
    </Modal>
  );
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', padding: 16 },
  round: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panel: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    gap: 14,
    paddingTop: 18,
    paddingHorizontal: 20,
    paddingBottom: 40,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  heading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chips: { marginHorizontal: -20, flexGrow: 0 },
  chip: { minHeight: 44, borderRadius: 22, paddingHorizontal: 16, justifyContent: 'center' },
  facts: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  value: { fontSize: 24, lineHeight: 30, fontVariant: ['tabular-nums'] },
  bar: { flexDirection: 'row', height: 10, borderRadius: 5, overflow: 'hidden', gap: 2 },
  legend: { flexDirection: 'row', justifyContent: 'space-between' },
  speed: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  small: { fontSize: 14 },
});
