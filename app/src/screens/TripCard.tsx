import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { ReadRoute } from '../fuel/historySource';
import { t } from '../i18n';
import { openMap } from '../popup/links';
import type { RoutePoint } from '../tracking/trip';
import { Icon } from './MainScreen';
import { wayName } from './places';
import { googleMapsUrl } from './route';
import { pressed, Txt } from './tripParts';
import { TripSky } from './TripSky';
import { clock, duration, number, road, type Drive } from './trips';

const TOP = 58;
const BOTTOM = 84;
const ROAD = 142;
const WHITE = '#ffffff';
const noRoute: RoutePoint[] = [];

/** One trip: its road under the sky it began in, and what it took. Without a route it is lower. */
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
  const running = trip.id === null;
  const google = running ? null : googleMapsUrl(route);
  const title = wayName(route) ?? road(trip);
  const when = running ? t('Sürüş sürüyor') : clock(trip.startedAt);
  const other = trip.excluded ? `${t('Başka araç')}, ${t('yakıt hesabı dışında')}` : null;
  const height = TOP + (drawn ? ROAD : 0) + BOTTOM;
  const facts = [
    [number(trip.distanceKm, 1), 'km'],
    [duration(trip), ''],
    [number(trip.fuelLitres, 1), 'L'],
  ];
  return (
    <View style={[s.card, { height }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[title, when, ...facts.map((fact) => fact.join(' ').trim()), other]
          .filter(Boolean)
          .join(', ')}
        accessibilityHint={drawn ? t('Yolculuğu haritada açar') : t('Yolculuk ayrıntılarını açar')}
        onPress={() => onOpen(trip.id, drawn)}
        style={pressed}
      >
        <TripSky
          points={route}
          startedAt={trip.startedAt}
          muted={trip.excluded}
          width={width}
          height={height}
          top={TOP}
          bottom={BOTTOM}
        />
        <View style={s.head}>
          <View style={s.flex}>
            <Txt kind="heading" color={WHITE} numberOfLines={1} adjustsFontSizeToFit>
              {title}
            </Txt>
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
      </Pressable>
      {google && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Google Maps’te aç')}
          accessibilityHint={t('Bu yolu Google Maps’e gönderir')}
          onPress={() => openMap(google)}
          style={(p) => [s.google, pressed(p)]}
        >
          <Icon name="navigate" color={WHITE} size={22} />
        </Pressable>
      )}
    </View>
  );
});

const s = StyleSheet.create({
  flex: { flex: 1 },
  card: { borderRadius: 28, overflow: 'hidden' },
  head: {
    position: 'absolute',
    top: 16,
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
    bottom: 18,
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 10,
  },
  fact: { flex: 1, fontVariant: ['tabular-nums'] },
  km: { flex: 1.5, fontSize: 34, lineHeight: 42 },
  google: {
    position: 'absolute',
    right: 16,
    bottom: 18,
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#ffffff30',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
