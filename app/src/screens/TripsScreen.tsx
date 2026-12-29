import { useMemo, useState, type ReactNode } from 'react';
import { FlatList, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import type { ReadRoute } from '../fuel/historySource';
import { t } from '../i18n';
import { useColors } from './colors';
import { Icon } from './MainScreen';
import { googleMap } from './mapProvider';
import { MapPage } from './MapPage';
import { NoTrips } from './NoTrips';
import { TripCard } from './TripCard';
import { TripDetails } from './TripDetails';
import { pressed, Txt } from './tripParts';
import { newestFirst, type Drive } from './trips';
import { useLocalDay } from './useLocalDay';

const SIDE = 16;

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
  const width = useWindowDimensions().width - 2 * SIDE;
  const now = useLocalDay();
  const sorted = useMemo(() => newestFirst(trips), [trips]);
  const [openId, open] = useState<number | null>();
  const opened = openId === undefined ? undefined : trips.find(({ id }) => id === openId);
  const [mapId, openMap] = useState<number | null>();
  const onMap = mapId === undefined ? undefined : trips.find(({ id }) => id === mapId);
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <FlatList
        data={sorted}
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
            <Txt accessibilityRole="header" color={c.text} style={s.title}>
              {t('Yolculuklar')}
            </Txt>
            {waiting}
          </View>
        }
        ListEmptyComponent={
          waiting ? undefined : (
            <View style={s.inset}>
              <NoTrips tracking={tracking} onSettings={onSettings} onReading={onReading} />
            </View>
          )
        }
        ListFooterComponent={
          sorted.length ? (
            <Txt kind="small" color={c.muted} style={s.note}>
              {googleMap
                ? t('Yolculukların telefonunda kayıtlıdır. Haritayı Google gönderir.')
                : t('Yolculukların telefonunda kayıtlıdır. Haritayı Apple gönderir.')}
            </Txt>
          ) : undefined
        }
        renderItem={({ item }) => (
          <TripCard
            trip={item}
            now={now}
            width={width}
            readRoute={readRoute}
            onOpen={open}
            onMap={openMap}
          />
        )}
      />
      {onMap && (
        <MapPage trip={onMap} trips={trips} readRoute={readRoute} back={() => openMap(undefined)} />
      )}
      {opened && (
        <TripDetails
          trip={opened}
          trips={trips}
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
  list: { paddingHorizontal: SIDE, paddingBottom: 38, gap: 16 },
  top: { paddingTop: 10, gap: 12 },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 30, lineHeight: 38, fontWeight: '700', paddingHorizontal: 6 },
  inset: { paddingHorizontal: 6 },
  note: { textAlign: 'center', paddingHorizontal: 20 },
});
