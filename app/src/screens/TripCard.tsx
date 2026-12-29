import { memo, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { ReadRoute } from '../fuel/historySource';
import { t } from '../i18n';
import { openMap } from '../popup/links';
import type { Position } from '../tracking/trip';
import { useColors } from './colors';
import { Icon } from './MainScreen';
import { wayName } from './places';
import { googleMapsUrl } from './route';
import { TripMap } from './TripMap';
import { Expand, pressed, Txt } from './tripParts';
import { duration, number, road, started, type Drive } from './trips';

const MAP = 178;
/** Room for the pin above the road, and for Apple's name below it. */
const EDGES = { top: 48, right: 44, bottom: 34, left: 44 };
const noRoute: Position[] = [];

/** One trip on a map of its own, with what it took below. Without a route it has no map. */
export const TripCard = memo(function TripCard({
  trip,
  now,
  width,
  readRoute,
  onOpen,
  onMap,
}: {
  trip: Drive;
  now: number;
  width: number;
  readRoute?: ReadRoute;
  onOpen: (id: number | null) => void;
  onMap: (id: number | null) => void;
}) {
  const c = useColors();
  const route = useMemo(() => readRoute?.(trip) ?? noRoute, [readRoute, trip]);
  const roads = useMemo(() => [{ points: route, muted: trip.excluded }], [route, trip.excluded]);
  const running = trip.id === null;
  const google = running ? null : googleMapsUrl(route);
  const title = wayName(route) ?? road(trip);
  const when = running ? t('Sürüş sürüyor') : started(trip, now);
  const color = trip.excluded ? c.muted : c.text;
  const facts = [
    [number(trip.distanceKm, 1), 'km'],
    [duration(trip), t('süre')],
    [number(trip.fuelLitres, 1), t('litre')],
  ];
  return (
    <View style={[s.card, { backgroundColor: c.panel }]}>
      {route.length > 1 && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${title}, ${t('Gidilen yolun haritası')}`}
          accessibilityHint={t('Haritayı büyütür')}
          onPress={() => onMap(trip.id)}
          style={pressed}
        >
          <TripMap still routes={roads} width={width} height={MAP} edges={EDGES} />
          <Expand />
        </Pressable>
      )}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[
          title,
          when,
          ...facts.map(([value, unit]) => `${value} ${unit}`),
          ...(trip.excluded ? [t('Başka araç'), t('yakıt hesabı dışında')] : []),
        ].join(', ')}
        accessibilityHint={t('Yolculuk ayrıntılarını açar')}
        onPress={() => onOpen(trip.id)}
        style={pressed}
      >
        <View style={s.body}>
          <View style={s.head}>
            <Txt kind="heading" color={color} style={s.flex}>
              {title}
            </Txt>
            <Txt kind="small" color={running ? c.accent : c.muted}>
              {when}
            </Txt>
          </View>
          <View style={[s.facts, google !== null && { paddingRight: 52 }]}>
            {facts.map(([value, unit]) => (
              <View key={unit} style={s.flex}>
                <Txt
                  kind="heading"
                  color={color}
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
          </View>
          {trip.excluded && (
            <Txt kind="small" color={c.muted}>
              {t('Başka araç')}, {t('yakıt hesabı dışında')}
            </Txt>
          )}
        </View>
      </Pressable>
      {google && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Google Maps’te aç')}
          accessibilityHint={t('Bu yolu Google Maps’e gönderir')}
          onPress={() => openMap(google)}
          style={(p) => [
            s.google,
            { backgroundColor: c.bg, bottom: trip.excluded ? 48 : 20 },
            pressed(p),
          ]}
        >
          <Icon name="navigate" color={c.accent} size={22} />
        </Pressable>
      )}
    </View>
  );
});

const s = StyleSheet.create({
  flex: { flex: 1 },
  card: { borderRadius: 26, overflow: 'hidden' },
  body: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 16, gap: 10 },
  head: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  facts: { flexDirection: 'row', gap: 8 },
  value: { fontSize: 24, lineHeight: 30, fontVariant: ['tabular-nums'] },
  google: {
    position: 'absolute',
    right: 16,
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
