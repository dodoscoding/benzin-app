import { useLocalDay } from './useLocalDay';
import { useMemo } from 'react';
import { Modal, Pressable, ScrollView, SectionList, StyleSheet, View } from 'react-native';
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
} from './model';
import { Icon, Panel, pressed, s, Txt, useTheme } from './ui';

type RowProps = { trip: Drive; onOpen: (trip: Drive) => void };

export function TripRow({ trip, onOpen, inList = false }: RowProps & { inList?: boolean }) {
  const c = useTheme();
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
      style={(p) => [
        s.row,
        inList
          ? [styles.item, { borderBottomColor: c.line }]
          : { padding: 14, backgroundColor: c.panel, borderRadius: 20 },
        pressed(p),
      ]}
    >
      <Icon name={isHighway(trip) ? 'road' : 'city'} color={trip.excluded ? c.muted : c.accent} />
      <View style={s.flex}>
        <Txt color={trip.excluded ? c.muted : c.text}>{label}</Txt>
        <Txt kind="small" color={c.muted}>
          {times}
        </Txt>
      </View>
      <Txt
        kind="button"
        color={trip.excluded ? c.muted : c.text}
        style={trip.excluded && { textDecorationLine: 'line-through' }}
      >
        {distance}
      </Txt>
    </Pressable>
  );
}

export function NoTrips() {
  const c = useTheme();
  return (
    <Panel>
      <Txt kind="heading">Henüz yolculuk yok</Txt>
      <Txt color={c.muted}>
        Takip açıkken yaptığın ilk sürüş, park ettikten birkaç dakika sonra burada görünür.
      </Txt>
    </Panel>
  );
}

export function TripsScreen({
  trips,
  onOpen,
  back,
}: {
  trips: Drive[];
  onOpen: (trip: Drive) => void;
  back: () => void;
}) {
  const c = useTheme();
  const now = useLocalDay();
  const sections = useMemo(() => groupTrips(trips, now), [trips, now]);
  return (
    <SectionList
      sections={sections}
      keyExtractor={(trip) => String(trip.id)}
      stickySectionHeadersEnabled={false}
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={styles.list}
      ListHeaderComponent={
        <View style={[s.row, styles.header]}>
          <Pressable
            accessibilityLabel="Geri"
            accessibilityRole="button"
            onPress={back}
            style={(p) => [s.circle, pressed(p)]}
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
        </View>
      }
      renderSectionHeader={({ section }) => (
        <Txt accessibilityRole="header" kind="button" color={c.text} style={styles.section}>
          {section.title}
        </Txt>
      )}
      renderItem={({ item }) => <TripRow inList trip={item} onOpen={onOpen} />}
    />
  );
}

export function TripDetailsScreen({
  trip,
  back,
  onExclude,
}: {
  trip: Drive;
  back: () => void;
  onExclude: (excluded: boolean) => void;
}) {
  const c = useTheme();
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
          <View style={s.between}>
            <Txt kind="heading" color={c.text} accessibilityRole="header">
              {trip.excluded ? 'Başka araç' : road(trip)}
            </Txt>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Kapat"
              onPress={back}
              style={(p) => [s.circle, pressed(p)]}
            >
              <Txt color={c.text} style={styles.close}>
                ×
              </Txt>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.body}>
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
                <View key={label} style={[s.between, styles.fact, { borderBottomColor: c.line }]}>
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
            <Pressable
              accessibilityRole="button"
              onPress={() => onExclude(!trip.excluded)}
              style={(p) => [s.button, styles.action, { backgroundColor: c.bg }, pressed(p)]}
            >
              <Txt kind="button" color={c.text} style={{ textAlign: 'center', flexShrink: 1 }}>
                {trip.excluded ? 'Bu benim aracım' : 'Bu benim aracım değil'}
              </Txt>
            </Pressable>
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
  item: { minHeight: 58, paddingVertical: 11, gap: 12, borderBottomWidth: 1 },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#00000066' },
  sheet: {
    maxHeight: '90%',
    paddingTop: 14,
    paddingHorizontal: 22,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
  },
  body: { gap: 16, paddingBottom: 40 },
  facts: { borderTopWidth: 1 },
  fact: { borderBottomWidth: 1, paddingVertical: 12, flexWrap: 'wrap' },
  close: { fontSize: 27, lineHeight: 32 },
  action: { borderRadius: 27 },
});
