import { memo, useMemo, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { ReadRoute } from '../fuel/historySource';
import { t } from '../i18n';
import { placeIcon } from '../places/placeIcon';
import type { RoutePoint } from '../tracking/trip';
import { lightAt, skies } from './daylight';
import { Icon } from './MainScreen';
import { ARROW, wayName } from './places';
import { RoadMap } from './RoadMap';
import { speedShares } from './speed';
import type { TripLook } from './tripLook';
import { pressed, SpeedBar, Txt } from './tripParts';
import { clock, consumption, dayName, duration, number, road, type Drive } from './trips';
import { TripShade } from './TripShade';

const HEIGHTS: Record<TripLook, number> = { satellite: 172, colour: 186 };
const WHITE = '#ffffff';
const SOFT = '#c3cedb';
const DARK = ['#141a22', '#141a22', '#141a22'] as const;
const noRoute: RoutePoint[] = [];

/** One trip: its road on a map, and what it took. Without a route it has no map. */
export const TripCard = memo(function TripCard({
  trip,
  look,
  width,
  readRoute,
  onOpen,
  onMove,
}: {
  trip: Drive;
  look: TripLook;
  width: number;
  readRoute?: ReadRoute;
  /** On the large map, or without one to show, in the details. */
  onOpen: (id: number | null, hasRoute: boolean) => void;
  /** Asks which other car it was. Not while the trip goes on. */
  onMove?: (id: number) => void;
}) {
  const route = useMemo(() => readRoute?.(trip) ?? noRoute, [readRoute, trip]);
  const drawn = route.length > 1;
  const shares = useMemo(() => speedShares(route), [route]);
  const title = wayName(route, trip) ?? road(trip);
  // Those without a car stand apart from the days.
  const day = trip.unknown ? `${dayName(trip)}, ` : '';
  const when = trip.id === null ? t('Sürüş sürüyor') : day + clock(trip.startedAt);
  const took = duration(trip);
  const fuel = `${number(trip.fuelLitres, 1)} L`;
  const average = consumption(trip);
  const other = trip.excluded
    ? `${trip.unknown ? t('Belirsiz') : t('Başka araç')}, ${t('yakıt hesabı dışında')}`
    : null;
  const moveLabel = trip.unknown ? t('Aracı seç') : t('Başka aracıma taşı');
  const move = onMove && trip.id !== null ? () => onMove(trip.id!) : undefined;
  const height = HEIGHTS[look];
  const colour = look === 'colour';
  const light = trip.excluded ? 'muted' : lightAt(trip.startedAt, route[0]);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        title,
        when,
        `${number(trip.distanceKm, 1)} km`,
        took,
        !trip.unknown && fuel,
        other,
      ]
        .filter(Boolean)
        .join(', ')}
      accessibilityHint={drawn ? t('Yolculuğu haritada açar') : t('Yolculuk ayrıntılarını açar')}
      // VoiceOver doesn't find a button inside another one.
      accessibilityActions={move && [{ name: 'move', label: moveLabel }]}
      onAccessibilityAction={move}
      onPress={() => onOpen(trip.id, drawn)}
      style={(p) => [s.card, { height }, pressed(p)]}
    >
      {drawn && (
        <RoadMap route={route} look={look} muted={trip.excluded} width={width} height={height} />
      )}
      <TripShade
        name={colour ? light : 'dark'}
        colours={colour ? skies[light] : DARK}
        strength={colour ? 1 : 0.94}
        whole={!drawn}
        width={width}
        height={height}
      />
      <View style={s.texts}>
        <WayTitle trip={trip} title={title} below={colour} />
        <View style={s.distance}>
          <Txt color={WHITE} numberOfLines={1} maxFontSizeMultiplier={1.15} style={s.km}>
            {number(trip.distanceKm, 1)}
            <Txt color={WHITE} style={s.unit}>
              {' km'}
            </Txt>
          </Txt>
          {move && (
            <Pressable hitSlop={10} onPress={move} style={(p) => [s.move, pressed(p)]}>
              <Icon name="car" color={WHITE} size={18} />
            </Pressable>
          )}
        </View>
        <View style={s.facts}>
          {other ? (
            <>
              <Line>{`${when} · ${took}`}</Line>
              <Line>{other}</Line>
            </>
          ) : colour ? (
            <>
              <View style={s.both}>
                <Line icon="clock">{`${when} · ${took}`}</Line>
                <Line icon="pump">{fuel}</Line>
              </View>
              {shares && (
                <View style={s.bar}>
                  <SpeedBar shares={shares} />
                </View>
              )}
            </>
          ) : (
            <>
              <Line icon="clock">{`${when} · ${took}`}</Line>
              <Line icon="pump">
                {average === null ? fuel : `${fuel} · ${number(average, 1)} L/100 km`}
              </Line>
            </>
          )}
        </View>
      </View>
    </Pressable>
  );
});

function Line({ icon, children }: { icon?: 'clock' | 'pump'; children: ReactNode }) {
  return (
    <View style={s.line}>
      {icon && <Icon name={icon} color={SOFT} size={16} />}
      <Txt
        color={WHITE}
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={1.15}
        style={s.fact}
      >
        {children}
      </Txt>
    </View>
  );
}

/** With an icon at the driver's own places. The card already reads it out. */
function WayTitle({
  trip: { from, to },
  title,
  below,
}: {
  trip: Drive;
  title: string;
  /** The end below the start instead of beside it. */
  below: boolean;
}) {
  const ends = title.split(ARROW);
  if ((!below && !from && !to) || ends.length > 2)
    return (
      <Txt
        color={WHITE}
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={1.15}
        style={s.name}
      >
        {title}
      </Txt>
    );
  const own = ends.length === 2 ? [from, to] : [from ?? to];
  return (
    <View style={!below && s.way}>
      {ends.map((name, i) => {
        const place = own[i];
        return (
          <View key={i} style={s.end}>
            {i > 0 && (
              <Txt color={SOFT} maxFontSizeMultiplier={1.15} style={s.name}>
                →
              </Txt>
            )}
            {place && <Icon name={placeIcon(place.kind, place.icon)} color={WHITE} size={18} />}
            <Txt color={WHITE} numberOfLines={1} maxFontSizeMultiplier={1.15} style={s.name}>
              {name}
            </Txt>
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: 28, overflow: 'hidden', backgroundColor: '#141a22' },
  // The road begins at the right of it.
  texts: { flex: 1, paddingTop: 17, paddingBottom: 16, paddingLeft: 20, maxWidth: '62%' },
  way: { flexDirection: 'row', gap: 6 },
  both: { flexDirection: 'row', gap: 12 },
  end: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  name: { fontSize: 17, lineHeight: 23, fontWeight: '600', flexShrink: 1 },
  km: {
    fontSize: 40,
    lineHeight: 50,
    fontWeight: '700',
    letterSpacing: -1.2,
    fontVariant: ['tabular-nums'],
  },
  distance: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  // Small enough to stay off a pin at the left end of the map, also after 100 km.
  move: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#ffffff2e',
  },
  unit: { fontSize: 17, fontWeight: '700', letterSpacing: 0 },
  facts: { flex: 1, justifyContent: 'flex-end', gap: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  fact: {
    fontSize: 15,
    lineHeight: 20,
    fontWeight: '500',
    flexShrink: 1,
    fontVariant: ['tabular-nums'],
  },
  bar: { width: 160, paddingTop: 7, paddingBottom: 4 },
});
