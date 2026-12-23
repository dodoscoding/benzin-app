import { useState } from 'react';
import { SafeAreaView } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { FuelScreen } from './FuelScreen';
import { PreviewDial } from './PreviewDial';
import type { FuelPageEstimate } from './fuelPage';
import { MainScreen } from './MainScreen';
import { TripsScreen } from './TripsScreen';
import { sampleTrips } from './sampleTrips';
import { EntrySheet } from './EntrySheet';
import type { Reading, Fill } from './entries';
import { setTripExcluded } from './trips';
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
// Keep the prototype figures isolated until #13 supplies the real estimate.
function sampleEstimate(
  level: number,
  fills: readonly Fill[],
  readings: readonly Reading[],
): FuelPageEstimate {
  const range = rangeDisplay(km(level));
  const margin = 1 + (capacity - level) * 0.1;
  const lowest = Math.max(0, level - margin);
  const highest = Math.min(capacity, level + margin);
  const lastFull = fills.find((f) => f.full);
  const correction =
    readings.length > 1 && readings[0].time > (lastFull?.time ?? 0) ? readings[0] : lastFull;
  return {
    fuel: {
      litres: level,
      lowest,
      highest,
      rangeKm: range.km,
      lowFuel: range.low,
      span: { lowest: km(lowest), highest: km(highest) },
    },
    consumption: { city: 8.4, highway: 6 },
    lastCorrection: correction ? { time: correction.time } : null,
  };
}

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
        <FuelScreen
          estimate={sampleEstimate(level, fills, readings)}
          tankLitres={capacity}
          fillUps={fills}
          Dial={PreviewDial}
          back={back}
          {...buttons}
        />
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
