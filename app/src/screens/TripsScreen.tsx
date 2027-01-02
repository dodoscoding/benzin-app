import { useCallback, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Pressable, ScrollView, SectionList, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { ReadRoute } from '../fuel/historySource';
import { selected as ticked } from '../haptics';
import { deleteUnknownTrip } from '../db/fleet';
import { t } from '../i18n';
import { askToDelete } from './askToDelete';
import { useColors } from './colors';
import { DayCard } from './DayCard';
import { Icon } from './MainScreen';
import { googleMap } from './mapProvider';
import { MapPage } from './MapPage';
import { NoTrips } from './NoTrips';
import { TripCard } from './TripCard';
import { TripDetails } from './TripDetails';
import { onTripLookChanged, savedTripLook } from './tripLook';
import { pressed, Txt } from './tripParts';
import { byDay, dayName, number, totals, type Drive } from './trips';
import { useLocalDay } from './useLocalDay';

const SIDE = 16;
const UNKNOWN = 'unknown';
const noTrips: readonly Drive[] = [];

export function TripsScreen({
  onMove,
  onSettings,
  tracking,
  readRoute,
  trips,
  onSetExcluded,
  back,
  onReading,
  unknown = noTrips,
  places,
  carId,
  vehicles = [],
  onSwitch,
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
  /** Trips whose car isn't known. They stand above those of whichever car is shown. */
  unknown?: readonly Drive[];
  /** The driver's own places, beside the title. */
  places?: ReactNode;
  /** The car of these trips, for its picture. */
  carId?: number;
  /** With several cars, their trips are one tap apart. */
  vehicles?: readonly { id: number; name: string }[];
  onSwitch?: (id: number) => void;
}) {
  const c = useColors();
  const width = useWindowDimensions().width - 2 * SIDE;
  const now = useLocalDay();
  const look = useSyncExternalStore(onTripLookChanged, savedTripLook, savedTripLook);
  const days = useMemo(() => byDay(trips), [trips]);
  const sections = useMemo(
    () => (unknown.length ? [{ key: UNKNOWN, data: [...unknown] }, ...days] : days),
    [unknown, days],
  );
  const all = useMemo(() => [...unknown, ...trips], [unknown, trips]);
  /** The trip in progress has the id null. */
  const [openId, open] = useState<number | null>();
  const [mapId, openMap] = useState<number | null>();
  const opened = openId === undefined ? undefined : all.find(({ id }) => id === openId);
  const onMap = mapId === undefined ? undefined : all.find(({ id }) => id === mapId);
  const onOpen = useCallback(
    (id: number | null, hasRoute: boolean) => (hasRoute ? openMap(id) : open(id)),
    [],
  );
  const details = (trip: Drive, close: () => void) => (
    <TripDetails
      trip={trip}
      readRoute={readRoute}
      onMove={onMove}
      onMap={close}
      back={close}
      onExclude={(excluded) => {
        if (trip.id !== null && trip.unknown) {
          const { id, startedAt } = trip;
          return askToDelete(startedAt, () => deleteUnknownTrip(id));
        }
        if (trip.id !== null) onSetExcluded(trip.id, excluded);
        close();
      }}
    />
  );
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <SectionList
        sections={sections}
        stickySectionHeadersEnabled={false}
        keyExtractor={({ id }) => String(id)}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={s.list}
        // Each card holds a map, so only the ones around the screen exist.
        initialNumToRender={3}
        maxToRenderPerBatch={2}
        windowSize={3}
        ListHeaderComponent={
          <View style={s.top}>
            {back && (
              <Pressable
                accessibilityLabel={t('Geri')}
                accessibilityRole="button"
                onPress={back}
                style={(p) => [s.back, { backgroundColor: c.panel }, pressed(p)]}
              >
                <Icon name="back" color={c.text} size={24} />
              </Pressable>
            )}
            <View style={s.head}>
              <Txt
                accessibilityRole="header"
                color={c.text}
                numberOfLines={1}
                maxFontSizeMultiplier={1.2}
                style={s.title}
              >
                {t('Yolculuklar')}
              </Txt>
              {places}
            </View>
            {vehicles.length > 1 && onSwitch && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                accessibilityLabel={t('Araç seç')}
                style={s.cars}
                contentContainerStyle={s.carRow}
              >
                {vehicles.map(({ id, name }) => {
                  const on = id === carId;
                  return (
                    <Pressable
                      key={id}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      onPress={() => {
                        if (on) return;
                        ticked();
                        onSwitch(id);
                      }}
                      style={(p) => [
                        s.chip,
                        { backgroundColor: on ? c.accent : c.panel },
                        pressed(p),
                      ]}
                    >
                      <Txt kind="button" color={on ? c.onAccent : c.text} style={s.carName}>
                        {name}
                      </Txt>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
          </View>
        }
        ListEmptyComponent={
          <View style={s.inset}>
            <NoTrips tracking={tracking} onSettings={onSettings} onReading={onReading} />
          </View>
        }
        ListFooterComponent={
          all.length ? (
            <Txt kind="small" color={c.muted} style={s.note}>
              {googleMap
                ? t(
                    'Yolculukların telefonunda kayıtlıdır. Küçük haritaları Apple, büyüğünü Google gönderir.',
                  )
                : t('Yolculukların telefonunda kayıtlıdır. Haritayı Apple gönderir.')}
            </Txt>
          ) : undefined
        }
        renderSectionHeader={({ section: { key, data } }) => {
          if (key === UNKNOWN)
            return (
              <View style={s.unknown}>
                <Txt kind="heading" color={c.text} accessibilityRole="header">
                  {t('Belirsiz')}
                </Txt>
                <Txt kind="small" color={c.muted}>
                  {t('Araç tanınmadı. Hangi araçla gittiğini araba simgesinden seç. O zamana kadar yakıt hesabına katılmaz.')}
                </Txt>
              </View>
            );
          if (key === days[0].key)
            return (
              <View style={s.last}>
                <DayCard trips={data} carId={carId} width={width} readRoute={readRoute} now={now} />
              </View>
            );
          const { km, litres } = totals(data);
          return (
            <View accessible accessibilityRole="header" style={s.day}>
              <Txt kind="heading" color={c.text}>
                {dayName(data[0], now)}
              </Txt>
              {km > 0 && (
                <Txt kind="small" color={c.muted}>
                  {number(km, 1)} km · {number(litres, 1)} L
                </Txt>
              )}
            </View>
          );
        }}
        renderItem={({ item }) => (
          <View style={s.item}>
            <TripCard
              trip={item}
              look={look}
              width={width}
              readRoute={readRoute}
              onOpen={onOpen}
              onMove={onMove}
            />
          </View>
        )}
      />
      {onMap && (
        <MapPage
          trip={onMap}
          trips={all}
          readRoute={readRoute}
          back={() => openMap(undefined)}
          details={details}
        />
      )}
      {opened && details(opened, () => open(undefined))}
    </View>
  );
}

const s = StyleSheet.create({
  list: { paddingHorizontal: SIDE, paddingBottom: 38 },
  top: { paddingTop: 10, gap: 12 },
  day: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 6,
    paddingTop: 14,
    paddingBottom: 10,
  },
  item: { paddingBottom: 12 },
  unknown: { gap: 2, paddingHorizontal: 6, paddingTop: 14, paddingBottom: 10 },
  // To the edges of the screen, past the list's own.
  cars: { marginHorizontal: -SIDE, flexGrow: 0 },
  carRow: { paddingHorizontal: SIDE, gap: 8 },
  chip: { minHeight: 44, borderRadius: 22, paddingHorizontal: 16, justifyContent: 'center' },
  carName: { fontSize: 15 },
  last: { paddingTop: 14, paddingBottom: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 30, lineHeight: 38, fontWeight: '700', paddingHorizontal: 6 },
  inset: { paddingHorizontal: 6, paddingTop: 12 },
  note: { textAlign: 'center', paddingHorizontal: 20, marginTop: 6 },
});
