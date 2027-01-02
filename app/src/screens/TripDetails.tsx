import { useContext, useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { ReadRoute } from '../fuel/historySource';
import { t } from '../i18n';
import { nameOf } from '../places/names';
import { openMap } from '../popup/links';
import { PopupHost } from '../popup/PopupHost';
import type { RoutePoint } from '../tracking/trip';
import { useColors } from './colors';
import { Icon } from './MainScreen';
import { OwnPlaces, stopMarks } from './marks';
import { placeName, wayName } from './places';
import { googleMapsUrl } from './route';
import { EndMark, Expand, pressed, StopSign, Txt } from './tripParts';
import { TripMap } from './TripMap';
import { clock, date, duration, number, road, timeText, type Drive } from './trips';

const MAP = 220;
/** Keeps the road off the map's edges. */
const EDGES = { top: 60, right: 40, bottom: 32, left: 40 };
const noRoute: RoutePoint[] = [];

/** One trip: its road, when it was, what it took, and what can be done with it. */
export function TripDetails({
  onMove,
  readRoute,
  trip,
  onMap,
  back,
  onExclude,
}: {
  trip: Drive;
  /** Shows the large map, which these details are over. */
  onMap: () => void;
  back: () => void;
  onMove?: (id: number) => void;
  readRoute?: ReadRoute;
  onExclude: (excluded: boolean) => void;
}) {
  const c = useColors();
  const width = Math.min(useWindowDimensions().width, 500) - 44;
  const route = useMemo(() => readRoute?.(trip) ?? noRoute, [readRoute, trip]);
  const roads = useMemo(
    () => [{ points: route, muted: trip.excluded, bySpeed: !trip.excluded }],
    [route, trip.excluded],
  );
  const places = useContext(OwnPlaces);
  const stops = useMemo(() => stopMarks(route, places), [route, places]);
  const from = trip.from?.name ?? placeName(route[0]);
  const to = trip.to?.name ?? placeName(route[route.length - 1]);
  const google = googleMapsUrl(route);
  const color = trip.excluded ? c.muted : c.accent;
  const [day, lastDay] = [date(trip.startedAt), date(trip.endedAt)];
  const { id } = trip;
  return (
    <Modal transparent animationType="fade" onRequestClose={back}>
      {/* Kept as a view, so that the sheet's VoiceOver modality doesn't hide the popup. */}
      <View collapsable={false} style={s.overlay}>
        <Pressable accessible={false} onPress={back} style={StyleSheet.absoluteFill} />
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={back}
          style={[s.sheet, { backgroundColor: c.bg }]}
        >
          <View style={s.head}>
            <View style={s.flex}>
              <Txt kind="heading" color={c.text} accessibilityRole="header">
                {wayName(route, trip) ?? road(trip)}
              </Txt>
              <Txt kind="small" color={c.muted}>
                {trip.excluded ? `${day}, ${trip.unknown ? t('Belirsiz') : t('Başka araç')}` : day}
              </Txt>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Kapat')}
              onPress={back}
              style={(p) => [s.close, { backgroundColor: c.panel }, pressed(p)]}
            >
              <Icon name="close" color={c.text} size={20} />
            </Pressable>
          </View>
          {google && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Gidilen yolun haritası')}
              accessibilityHint={t('Haritayı büyütür')}
              onPress={onMap}
              style={(p) => [s.map, pressed(p)]}
            >
              <TripMap small routes={roads} width={width} height={MAP} edges={EDGES} />
              <Expand />
            </Pressable>
          )}
          <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false}>
            <View style={[s.card, { backgroundColor: c.panel }]}>
              <View style={s.way}>
                <View accessible style={s.end}>
                  <EndMark color={color} />
                  <View>
                    <Txt kind="heading" color={c.text} style={s.time}>
                      {clock(trip.startedAt)}
                    </Txt>
                    <Txt kind="small" color={c.muted}>
                      {from ?? t('Başlangıç')}
                    </Txt>
                  </View>
                </View>
                <View style={[s.between, { backgroundColor: color }]} />
                <View accessible style={s.end}>
                  <EndMark arrival color={color} />
                  <View style={{ flexShrink: 1 }}>
                    <Txt kind="heading" color={c.text} style={s.time}>
                      {id === null ? '–' : clock(trip.endedAt)}
                    </Txt>
                    <Txt kind="small" color={c.muted}>
                      {to ?? t('Varış')}
                      {day !== lastDay && ', ' + lastDay}
                    </Txt>
                  </View>
                </View>
              </View>
            </View>
            {stops.length > 0 && (
              <View style={[s.card, s.stops, { backgroundColor: c.panel }]}>
                <Txt kind="small" color={c.muted} accessibilityRole="header">
                  {t('Yoldaki duraklar')}
                </Txt>
                {stops.map((stop) => (
                  <View key={stop.from} accessible style={s.stop}>
                    <StopSign {...stop} small />
                    <Txt color={c.text} style={s.flex}>
                      {stop.kind
                        ? nameOf({ kind: stop.kind, name: stop.name ?? null })
                        : (placeName(stop) ?? t('Durak'))}
                    </Txt>
                    <Txt color={c.muted} kind="small">
                      {`${clock(stop.from)} · ${timeText(stop.until - stop.from)}`}
                    </Txt>
                  </View>
                ))}
              </View>
            )}
            <View style={s.facts}>
              {(
                [
                  ['route', t('Mesafe'), number(trip.distanceKm, 1), 'km'],
                  ['clock', t('Süre'), duration(trip), ''],
                  ['meter', t('Ortalama hız'), number(trip.averageMovingKmh), t('km/sa')],
                  ['pump', t('Tahmini yakıt'), number(trip.fuelLitres, 2), 'L'],
                ] as const
              )
                .filter(([icon]) => icon !== 'pump' || !trip.unknown)
                .map(([icon, label, value, unit]) => (
                <View key={label} accessible style={[s.fact, { backgroundColor: c.panel }]}>
                  <View style={s.factLabel}>
                    <Icon name={icon} color={color} size={18} />
                    <Txt color={c.muted} kind="small" style={{ flexShrink: 1 }}>
                      {label}
                    </Txt>
                  </View>
                  <Txt color={c.text} kind="heading" style={s.value}>
                    {value}
                    <Txt color={c.muted} kind="small">
                      {unit && ' ' + unit}
                    </Txt>
                  </Txt>
                </View>
              ))}
            </View>
            {(trip.missedKm ?? 0) >= 0.1 && (
              <Txt color={c.muted}>
                {t('İlk {km} km tahmini. iPhone uygulamayı yola çıktıktan sonra uyandırdı.', {
                  km: number(trip.missedKm!, 1),
                })}
              </Txt>
            )}
            {trip.excluded && (
              <Txt color={c.muted} accessibilityRole="alert">
                {t('Bu yolculuk yakıt hesabına dahil edilmiyor.')}
              </Txt>
            )}
            {id === null ? (
              <Txt color={c.muted}>
                {t('Yolculuk sürüyor. Başka araçtaysan bittiğinde buradan işaretleyebilirsin.')}
              </Txt>
            ) : (
              <>
                {google && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityHint={t('Bu yolu Google Maps’e gönderir')}
                    style={(p) => [s.action, { backgroundColor: c.accent }, pressed(p)]}
                    onPress={() => openMap(google)}
                  >
                    <Icon name="navigate" color={c.onAccent} />
                    <Txt color={c.onAccent} kind="button">
                      {t('Google Maps’te aç')}
                    </Txt>
                  </Pressable>
                )}
                <View style={[s.card, { backgroundColor: c.panel }]}>
                  {onMove && (
                    <Pressable
                      accessibilityRole="button"
                      style={(p) => [s.choice, pressed(p)]}
                      onPress={() => onMove(id)}
                    >
                      <Icon name="garage" color={c.accent} />
                      <Txt color={c.text} kind="button" style={s.flex}>
                        {trip.unknown ? t('Aracı seç') : t('Başka aracıma taşı')}
                      </Txt>
                      <Icon name="next" color={c.muted} size={17} />
                    </Pressable>
                  )}
                  {onMove && <View style={[s.line, { backgroundColor: c.line }]} />}
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => onExclude(!trip.excluded)}
                    style={(p) => [s.choice, pressed(p)]}
                  >
                    <Icon name={trip.excluded && !trip.unknown ? 'ok' : 'close'} color={c.accent} />
                    <Txt kind="button" color={c.text} style={s.flex}>
                      {trip.unknown
                        ? t('Benim aracım değildi, sil')
                        : trip.excluded
                          ? t('Bu benim aracım')
                          : t('Bu benim aracım değil')}
                    </Txt>
                  </Pressable>
                </View>
              </>
            )}
          </ScrollView>
        </View>
      </View>
      <PopupHost />
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: '#00000080',
  },
  sheet: {
    maxHeight: '92%',
    paddingTop: 18,
    paddingHorizontal: 22,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 14,
  },
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { gap: 12, paddingBottom: 40 },
  card: { borderRadius: 22, overflow: 'hidden' },
  stops: { paddingHorizontal: 18, paddingVertical: 14, gap: 10 },
  stop: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  way: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 16,
  },
  end: { flexDirection: 'row', gap: 9, flexShrink: 1, paddingTop: 0 },
  time: { fontVariant: ['tabular-nums'], lineHeight: 20 },
  between: {
    flex: 1,
    minWidth: 16,
    height: 3,
    borderRadius: 1.5,
    opacity: 0.3,
    marginTop: 8,
  },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  fact: {
    flexGrow: 1,
    flexBasis: '45%',
    borderRadius: 22,
    padding: 16,
    gap: 6,
  },
  factLabel: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  value: { fontVariant: ['tabular-nums'] },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderRadius: 26,
    minHeight: 52,
    padding: 12,
  },
  map: { borderRadius: 22, overflow: 'hidden', marginBottom: 12 },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 54,
    paddingHorizontal: 18,
  },
  line: { height: StyleSheet.hairlineWidth, marginLeft: 51 },
  flex: { flex: 1 },
});
