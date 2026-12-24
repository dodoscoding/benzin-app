import { useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  View,
  type TextProps,
} from 'react-native';
import { useLocalDay } from './useLocalDay';
import {
  clock,
  date,
  duration,
  groupTrips,
  isHighway,
  number,
  road,
  tripTimes,
  type Drive,
} from './trips';
import { useColors } from './colors';

const icons = {
  city: require('./icons/city.png'),
  road: require('./icons/road.png'),
  back: require('./icons/back.png'),
};

function Icon({
  name,
  color,
  size = 22,
}: {
  name: keyof typeof icons;
  color: string;
  size?: number;
}) {
  return (
    <Image
      accessible={false}
      source={icons[name]}
      style={{ width: size, height: size, tintColor: color }}
    />
  );
}

type TripTextProps = TextProps & {
  kind?: 'heading' | 'button' | 'body' | 'small';
  color: string;
};

function Txt({ kind = 'body', color, style, ...props }: TripTextProps) {
  return <Text {...props} style={[styles[kind], { color }, style]} />;
}

const pressed = ({ pressed }: { pressed: boolean }) => pressed && { opacity: 0.6 };

type RowProps = { trip: Drive; onOpen: (trip: Drive) => void };

function TripRow({ trip, onOpen }: RowProps) {
  const c = useColors();
  const distance = number(trip.distanceKm, 1) + ' km';
  const label = trip.excluded ? 'Başka araç' : road(trip);
  const times = tripTimes(trip);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        label,
        date(trip.startedAt),
        times,
        distance,
        trip.excluded && 'yakıt hesabı dışında',
      ]
        .filter(Boolean)
        .join(', ')}
      accessibilityHint="Yolculuk ayrıntılarını açar"
      onPress={() => onOpen(trip)}
      style={(p) => [styles.row, styles.item, { borderBottomColor: c.line }, pressed(p)]}
    >
      <Icon name={isHighway(trip) ? 'road' : 'city'} color={trip.excluded ? c.muted : c.accent} />
      <View style={styles.flex}>
        <Txt color={trip.excluded ? c.muted : c.text}>{label}</Txt>
        <Txt kind="small" color={c.muted}>
          {times}
        </Txt>
      </View>
      <Txt
        kind="button"
        color={trip.excluded ? c.muted : c.text}
        style={[styles.distance, trip.excluded && { textDecorationLine: 'line-through' }]}
      >
        {distance}
      </Txt>
    </Pressable>
  );
}

function NoTrips() {
  const c = useColors();
  return (
    <View style={[styles.panel, { backgroundColor: c.panel }]}>
      <Txt kind="heading" color={c.text}>
        Henüz yolculuk yok
      </Txt>
      <Txt color={c.muted}>
        Takip açıkken yaptığın ilk sürüş, park ettikten birkaç dakika sonra burada görünür.
      </Txt>
    </View>
  );
}

export function TripsScreen({
  onMove,
  onSettings,
  tracking,
  trips,
  onSetExcluded,
  back,
}: {
  onSettings?: () => void;
  tracking?: 'on' | 'limited' | 'off';
  onMove?: (id: number) => void;
  trips: readonly Drive[];
  onSetExcluded: (id: number, excluded: boolean) => void;
  back: () => void;
}) {
  const c = useColors();
  const [selectedId, setSelectedId] = useState<number | null>();
  const selected = selectedId === undefined ? undefined : trips.find((t) => t.id === selectedId);
  const now = useLocalDay();
  const sections = useMemo(() => groupTrips(trips, now), [trips, now]);
  return (
    <>
      <SectionList
        sections={sections}
        keyExtractor={(trip) => String(trip.id)}
        stickySectionHeadersEnabled={false}
        style={{ flex: 1, backgroundColor: c.bg }}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={[styles.row, styles.header]}>
            <Pressable
              accessibilityLabel="Geri"
              accessibilityRole="button"
              onPress={back}
              style={(p) => [styles.circle, pressed(p)]}
            >
              <Icon name="back" color={c.text} size={24} />
            </Pressable>
            <Txt accessibilityRole="header" color={c.text} kind="heading">
              Yolculuklar
            </Txt>
          </View>
        }
        ListEmptyComponent={
          <View style={{ marginTop: 22 }}>
            <NoTrips />
            {onSettings && (
              <Pressable
                accessibilityRole="button"
                onPress={onSettings}
                style={{ paddingVertical: 18, alignItems: 'center' }}
              >
                <Txt kind="button" color={c.accent}>
                  {tracking === 'off'
                    ? 'Takip kapalı · Ayarlardan aç  ›'
                    : tracking === 'limited'
                      ? 'Konum iznini kontrol et  ›'
                      : 'Takip ayarları  ›'}
                </Txt>
              </Pressable>
            )}
          </View>
        }
        renderSectionHeader={({ section }) => (
          <Txt accessibilityRole="header" kind="button" color={c.text} style={styles.section}>
            {section.title}
          </Txt>
        )}
        renderItem={({ item }) => <TripRow trip={item} onOpen={(trip) => setSelectedId(trip.id)} />}
      />
      {selected && (
        <TripDetailsScreen
          trip={selected}
          onMove={onMove}
          back={() => setSelectedId(undefined)}
          onExclude={(excluded) => {
            if (selected.id !== null) onSetExcluded(selected.id, excluded);
            setSelectedId(undefined);
          }}
        />
      )}
    </>
  );
}

export function TripDetailsScreen({
  onMove,
  trip,
  back,
  onExclude,
}: {
  trip: Drive;
  back: () => void;
  onMove?: (id: number) => void;
  onExclude: (excluded: boolean) => void;
}) {
  const c = useColors();
  const overnight = date(trip.startedAt) !== date(trip.endedAt);
  return (
    <Modal transparent animationType="fade" onRequestClose={back}>
      <View style={styles.overlay}>
        <Pressable accessible={false} onPress={back} style={StyleSheet.absoluteFill} />
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={back}
          style={[styles.sheet, { backgroundColor: c.panel }]}
        >
          <View style={styles.between}>
            <Txt kind="heading" color={c.text} accessibilityRole="header">
              {trip.excluded ? 'Başka araç' : road(trip)}
            </Txt>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Kapat"
              onPress={back}
              style={(p) => [styles.circle, pressed(p)]}
            >
              <Txt color={c.text} style={styles.close}>
                ×
              </Txt>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.sheetBody}>
            <Txt color={c.muted}>
              {overnight
                ? [trip.startedAt, trip.endedAt].map((ms) => date(ms) + ', ' + clock(ms)).join('\n')
                : date(trip.startedAt) + ', ' + tripTimes(trip)}
            </Txt>
            <View style={[styles.facts, { borderTopColor: c.line }]}>
              {[
                ['Mesafe', number(trip.distanceKm, 1) + ' km'],
                ['Süre', duration(trip)],
                ['Ortalama hız', number(trip.averageMovingKmh) + ' km/sa'],
                ['Tahmini yakıt', number(trip.fuelLitres, 2) + ' L'],
              ].map(([label, value]) => (
                <View
                  key={label}
                  style={[styles.between, styles.fact, { borderBottomColor: c.line }]}
                >
                  <Txt color={c.text}>{label}</Txt>
                  <Txt color={c.text} kind="button">
                    {value}
                  </Txt>
                </View>
              ))}
            </View>
            {trip.excluded && (
              <Txt color={c.muted} accessibilityRole="alert">
                Bu yolculuk yakıt hesabına dahil edilmiyor.
              </Txt>
            )}
            {onMove && trip.id !== null && (
              <Pressable
                accessibilityRole="button"
                style={styles.action}
                onPress={() => {
                  if (trip.id !== null) onMove(trip.id);
                }}
              >
                <Txt color={c.accent} kind="button">
                  Başka aracıma taşı ›
                </Txt>
              </Pressable>
            )}
            {trip.id === null ? (
              <Txt color={c.muted}>
                Yolculuk sürüyor. Başka araçtaysan bittiğinde buradan işaretleyebilirsin.
              </Txt>
            ) : (
              <Pressable
                accessibilityRole="button"
                onPress={() => onExclude(!trip.excluded)}
                style={(p) => [styles.action, { backgroundColor: c.bg }, pressed(p)]}
              >
                <Txt kind="button" color={c.text} style={{ textAlign: 'center', flexShrink: 1 }}>
                  {trip.excluded ? 'Bu benim aracım' : 'Bu benim aracım değil'}
                </Txt>
              </Pressable>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 38 },
  header: { marginLeft: -10, gap: 6 },
  section: { marginTop: 22, marginBottom: 4, fontSize: 17 },
  distance: { maxWidth: '45%', textAlign: 'right' },
  item: { minHeight: 58, paddingVertical: 11, gap: 12, borderBottomWidth: 1 },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#00000066' },
  sheet: {
    maxHeight: '90%',
    paddingTop: 14,
    paddingHorizontal: 22,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
  },
  sheetBody: { gap: 16, paddingBottom: 40 },
  facts: { borderTopWidth: 1 },
  fact: { borderBottomWidth: 1, paddingVertical: 12, flexWrap: 'wrap' },
  close: { fontSize: 27, lineHeight: 32 },
  action: { borderRadius: 27, minHeight: 54, justifyContent: 'center', padding: 12 },
  panel: { padding: 18, gap: 14, borderRadius: 22 },
  body: { fontSize: 16, lineHeight: 23 },
  small: { fontSize: 14, lineHeight: 20 },
  heading: { fontSize: 20, fontWeight: '700', flexShrink: 1 },
  button: { fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', alignItems: 'center' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  circle: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
});
