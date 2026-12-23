import { useState } from 'react';
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Svg, { Path } from 'react-native-svg';
import { MainScreen, EntryButtons, Icon } from './MainScreen';
import { TripsScreen } from './TripsScreen';
import { sampleTrips } from './sampleTrips';
import { EntrySheet } from './EntrySheet';
import type { Reading, Fill } from './entries';
import { date, number, setTripExcluded } from './trips';
import { latestTrip, rangeDisplay } from './main';
import { useColors } from './colors';

// Local interactions from birlesik.html. No tracker, storage or fuel engine writes.
const capacity = 50,
  average = 7.2;
const km = (level: number) => (level * 100) / average;
type Entry = 'fill' | 'reading';
function daysAgo(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.setHours(0, 0, 0, 0);
}
const history: Fill[] = [
  { time: daysAgo(4), litres: 41.2, full: true },
  { time: daysAgo(16), litres: 38.5, full: true },
  { time: daysAgo(25), litres: 20, full: false },
];
const dayLabel = (time: number) => (date(time) === date(Date.now()) ? 'Bugün' : date(time));

export function MainPreview({
  initialLevel = 34,
  onExit,
}: {
  initialLevel?: number;
  onExit: () => void;
}) {
  const c = useColors();
  const [page, setPage] = useState<'main' | 'fuel' | 'trips'>('main');
  const [entry, setEntry] = useState<Entry>();
  const [level, setLevel] = useState(initialLevel);
  const [readings, setReadings] = useState<Reading[]>(() => [{ time: daysAgo(2), km: 48210 }]);
  const [updated, setUpdated] = useState(() => new Date().setHours(8, 46, 0, 0));
  const [fills, setFills] = useState<Fill[]>(() =>
    initialLevel === 6
      ? history.slice(1)
      : initialLevel === capacity
        ? [{ time: daysAgo(0), litres: 21.4, full: true }, ...history]
        : history,
  );
  const [trips, setTrips] = useState(sampleTrips);
  const back = () => setPage('main');
  const buttons = { onFill: () => setEntry('fill'), onReading: () => setEntry('reading') };
  function change(delta: number) {
    setLevel((value) => Math.min(capacity, Math.max(0, value + delta)));
    setUpdated(Date.now());
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style="auto" />
      {page === 'trips' ? (
        <TripsScreen
          trips={trips}
          back={back}
          onSetExcluded={(id, excluded) => {
            const trip = trips.find((t) => t.id === id);
            if (!trip || excluded === trip.excluded) return;
            setTrips(setTripExcluded(trips, id, excluded));
            change(excluded ? trip.fuelLitres : -trip.fuelLitres);
          }}
        />
      ) : page === 'fuel' ? (
        <FuelPreview level={level} fills={fills} back={back} {...buttons} />
      ) : (
        <MainScreen
          name="C 200"
          image={require('../../prototype/sedan.png')}
          updatedAt={updated}
          level={level}
          capacity={capacity}
          rangeKm={km(level)}
          lastTrip={latestTrip(trips)}
          onTrips={() => setPage('trips')}
          onFuel={() => setPage('fuel')}
          onExitPreview={onExit}
          {...buttons}
        />
      )}
      {entry && (
        <EntrySheet
          kind={entry}
          history={readings}
          capacity={capacity}
          close={() => setEntry(undefined)}
          save={(record) => {
            if ('litres' in record) {
              const correction = fills.find((f) => f.full);
              if (!correction || record.time >= correction.time) {
                change(record.full ? capacity - level : record.litres);
              }
              setFills([record, ...fills].sort((a, b) => b.time - a.time));
            } else {
              const last = readings[0];
              if (last && record.time > last.time) change((-(record.km - last.km) * average) / 100);
              setReadings([record, ...readings].sort((a, b) => b.time - a.time));
            }
            setEntry(undefined);
          }}
        />
      )}
    </SafeAreaView>
  );
}

// Temporary fuel page until the shared dial is available (#13–14).
function FuelPreview({
  level,
  fills,
  back,
  onFill,
  onReading,
}: {
  level: number;
  fills: Fill[];
  back: () => void;
  onFill: () => void;
  onReading: () => void;
}) {
  const c = useColors();
  const range = rangeDisplay(km(level));
  const color = range.low ? c.amber : c.accent;
  const margin = 1 + (capacity - level) * 0.1;
  const lo = Math.max(0, level - margin),
    hi = Math.min(capacity, level + margin);
  const latestFull = fills.find((f) => f.full);
  const corrected = latestFull ? dayLabel(latestFull.time) : '—';
  const arc = 'M43 235 A134 134 0 1 1 257 235';
  const length = 134 * (2 * Math.PI - 2 * Math.asin(107 / 134));
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 22, paddingBottom: 10 }}>
      <View style={[s.row, { marginLeft: -10, gap: 6 }]}>
        <Pressable
          accessibilityLabel="Geri"
          accessibilityRole="button"
          onPress={back}
          style={s.icon}
        >
          <Icon name="back" color={c.text} size={24} />
        </Pressable>
        <Text style={[s.title, { color: c.text }]}>Yakıt</Text>
      </View>
      <View
        style={{
          alignSelf: 'center',
          width: '100%',
          maxWidth: 322,
          aspectRatio: 1.2,
          marginTop: 6,
        }}
      >
        <Svg width="100%" height="100%" viewBox="0 0 300 250" fill="none">
          <Path d={arc} stroke={c.line} strokeWidth={13} />
          <Path
            d={arc}
            stroke={color}
            strokeWidth={13}
            opacity={0.45}
            strokeDasharray={[(length * hi) / capacity, length]}
          />
          <Path
            d={arc}
            stroke={color}
            strokeWidth={13}
            strokeDasharray={[(length * lo) / capacity, length]}
          />
          <Path
            d="M57 224 A116 116 0 1 1 243 224"
            stroke={c.muted}
            strokeWidth={6}
            strokeDasharray={[2.57, 10.23]}
          />
        </Svg>
        <View
          style={{ position: 'absolute', top: '36%', alignSelf: 'center', alignItems: 'center' }}
        >
          <Text
            style={{
              fontSize: 54,
              fontWeight: '600',
              color: range.low ? color : c.text,
              letterSpacing: -2,
            }}
          >
            ~{range.km}
            <Text style={{ fontSize: 17, letterSpacing: 0 }}> km</Text>
          </Text>
          <Text style={[s.title, { color }]}>%{Math.round((level * 100) / capacity)}</Text>
        </View>
        <Text
          style={{
            position: 'absolute',
            bottom: 0,
            alignSelf: 'center',
            color: c.text,
            fontWeight: '600',
          }}
        >
          {number(level, 1)} / {capacity} L
        </Text>
      </View>
      <Text style={[s.title, { color: c.text, textAlign: 'center', marginTop: 18 }]}>
        {Math.round(km(lo))}–{Math.round(km(hi))} km
      </Text>
      <Text style={{ color: c.muted, textAlign: 'center', marginBottom: 16 }}>
        Gerçek menzil bu aralıkta olabilir
      </Text>
      {[
        ['Şehir içi tüketim', '8,4 L/100 km'],
        ['Şehir dışı tüketim', '6,0 L/100 km'],
        ['Son düzeltme', corrected],
      ].map(([label, value]) => (
        <View key={label} style={[s.row, s.fact, { borderColor: c.line }]}>
          <Text style={{ color: c.text }}>{label}</Text>
          <Text style={{ color: c.text, fontWeight: '600' }}>{value}</Text>
        </View>
      ))}
      <Text style={[s.title, { fontSize: 17, marginTop: 22, color: c.text }]}>Yakıt alımları</Text>
      {fills.map((f, i) => (
        <View key={i} style={[s.row, s.fact, { borderColor: c.line }]}>
          <View>
            <Text style={{ color: c.text }}>{dayLabel(f.time)}</Text>
            <Text style={{ color: c.muted, fontSize: 13 }}>
              {f.full ? 'Depo doldu' : 'Kısmi alım'}
            </Text>
          </View>
          <Text style={{ color: c.text, fontWeight: '600' }}>{number(f.litres, 1)} L</Text>
        </View>
      ))}
      <EntryButtons low={range.low} onFill={onFill} onReading={onReading} />
    </ScrollView>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  title: { fontWeight: '600', fontSize: 20 },
  fact: {
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    flexWrap: 'wrap',
  },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
