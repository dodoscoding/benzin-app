import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { ReadRoute } from '../fuel/historySource';
import { t } from '../i18n';
import { openMap } from '../popup/links';
import type { RoutePoint } from '../tracking/trip';
import { Icon } from './MainScreen';
import { placeIcon } from '../places/placeIcon';
import { ARROW, wayName } from './places';
import { googleMapsUrl } from './route';
import { pressed, Txt } from './tripParts';
import { TripMap } from './TripMap';
import { TripSky } from './TripSky';
import { clock, duration, number, road, type Drive } from './trips';

const MAP = 216;
const TEXTS = 104;
/** Over the lower end of the map, where the sky begins. */
const FADE = 64;
/** Room for the map's name and the pin above the road, and for the sky below it. */
const EDGES = { top: 62, right: 36, bottom: FADE + 4, left: 36 };
const WHITE = '#ffffff';
const noRoute: RoutePoint[] = [];

/** One trip: its road on a map, and what it took on the sky it began in. Without a route it has no map. */
export const TripCard = memo(function TripCard({
  trip,
  width,
  readRoute,
  onOpen,
}: {
  trip: Drive;
  width: number;
  readRoute?: ReadRoute;
  /** On the large map, or without one to show, in the details. */
  onOpen: (id: number | null, hasRoute: boolean) => void;
}) {
  const route = useMemo(() => readRoute?.(trip) ?? noRoute, [readRoute, trip]);
  const drawn = route.length > 1;
  const roads = useMemo(() => [{ points: route, muted: trip.excluded }], [route, trip.excluded]);
  const running = trip.id === null;
  const google = running ? null : googleMapsUrl(route);
  const title = wayName(route, trip) ?? road(trip);
  const when = running ? t('Sürüş sürüyor') : clock(trip.startedAt);
  const other = trip.excluded ? `${t('Başka araç')}, ${t('yakıt hesabı dışında')}` : null;
  const facts = [
    [number(trip.distanceKm, 1), 'km'],
    [duration(trip), ''],
    [number(trip.fuelLitres, 1), 'L'],
  ];
  return (
    <View style={s.card}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[title, when, ...facts.map((fact) => fact.join(' ').trim()), other]
          .filter(Boolean)
          .join(', ')}
        accessibilityHint={drawn ? t('Yolculuğu haritada açar') : t('Yolculuk ayrıntılarını açar')}
        onPress={() => onOpen(trip.id, drawn)}
        style={pressed}
      >
        {drawn && <TripMap small routes={roads} width={width} height={MAP} edges={EDGES} />}
        <View style={drawn && s.sky}>
          <TripSky
            startedAt={trip.startedAt}
            place={route[0]}
            muted={trip.excluded}
            width={width}
            height={drawn ? FADE + TEXTS : TEXTS + 8}
            fade={drawn ? FADE : 0}
          />
          <View style={[s.head, { top: drawn ? FADE + 4 : 14 }]}>
            <View style={s.flex}>
              <WayTitle trip={trip} title={title} />
              {other && (
                <Txt kind="small" color={WHITE} numberOfLines={1}>
                  {other}
                </Txt>
              )}
            </View>
            <Txt kind="button" color={WHITE}>
              {when}
            </Txt>
          </View>
          <View style={[s.facts, google !== null && { right: 74 }]}>
            {facts.map(([value, unit], i) => (
              <Txt
                key={i}
                kind="heading"
                color={WHITE}
                numberOfLines={1}
                adjustsFontSizeToFit
                maxFontSizeMultiplier={1.3}
                style={[s.fact, i === 0 && s.km]}
              >
                {value}
                <Txt kind="small" color={WHITE}>
                  {unit && ' ' + unit}
                </Txt>
              </Txt>
            ))}
          </View>
        </View>
      </Pressable>
      {google && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Google Maps’te aç')}
          accessibilityHint={t('Bu yolu Google Maps’e gönderir')}
          onPress={() => openMap(google)}
          style={(p) => [s.google, pressed(p)]}
        >
          <Icon name="navigate" color={WHITE} size={20} />
        </Pressable>
      )}
    </View>
  );
});

/** With an icon at the driver's own places. The trip's button already reads it out. */
function WayTitle({ trip: { from, to }, title }: { trip: Drive; title: string }) {
  const ends = title.split(ARROW);
  if ((!from && !to) || ends.length > 2)
    return (
      <Txt kind="heading" color={WHITE} numberOfLines={1} adjustsFontSizeToFit>
        {title}
      </Txt>
    );
  const own = ends.length === 2 ? [from, to] : [from ?? to];
  return (
    <View style={s.way}>
      {ends.map((name, i) => {
        const kind = own[i]?.kind;
        return (
          <View key={i} style={s.end}>
            {i > 0 && (
              <Txt kind="heading" color={WHITE}>
                →
              </Txt>
            )}
            {kind && <Icon name={placeIcon(kind)} color={WHITE} size={20} />}
            <Txt kind="heading" color={WHITE} numberOfLines={1}>
              {name}
            </Txt>
          </View>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  way: { flexDirection: 'row', gap: 7 },
  end: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  flex: { flex: 1 },
  sky: { marginTop: -FADE },
  card: { borderRadius: 28, overflow: 'hidden' },
  head: {
    position: 'absolute',
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
  },
  facts: {
    position: 'absolute',
    left: 20,
    right: 20,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
  },
  fact: { flex: 1, fontVariant: ['tabular-nums'] },
  km: { flex: 1.5, fontSize: 34, lineHeight: 42 },
  google: {
    position: 'absolute',
    right: 16,
    bottom: 13,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#ffffff26',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
