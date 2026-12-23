import { useMemo, useState, useSyncExternalStore } from 'react';
import { SafeAreaView } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { fuelState } from '../fuel/fuelState';
import { memorySource } from '../fuel/historySource';
import { sampleHistory, type Sample } from '../fuel/sampleHistory';
import { FuelScreen } from './FuelScreen';
import { PreviewDial } from './PreviewDial';
import { MainScreen } from './MainScreen';
import { TripsScreen } from './TripsScreen';
import { EntrySheet } from './EntrySheet';
import { latestTrip } from './main';
import { useColors } from './colors';

export function MainPreview({ sample, onExit }: { sample: Sample; onExit: () => void }) {
  const c = useColors();
  const [page, setPage] = useState<'main' | 'fuel' | 'trips'>('main');
  const [entry, setEntry] = useState<'fill' | 'reading'>();
  // The only place that knows where the history comes from. Storage (#11) replaces this source.
  const [source] = useState(() => memorySource(sampleHistory(sample)));
  const history = useSyncExternalStore(source.subscribe, source.read);
  const { estimate, trips, updatedAt } = useMemo(() => fuelState(history), [history]);
  const { fuel } = estimate;
  const { tankLitres } = history.car;
  const back = () => setPage('main');
  const buttons = { onFill: () => setEntry('fill'), onReading: () => setEntry('reading') };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style="auto" />
      {page === 'trips' ? (
        <TripsScreen trips={trips} back={back} onSetExcluded={source.setNotMyCar} />
      ) : page === 'fuel' || !fuel || updatedAt === null ? (
        // The main screen can't show an unknown level yet, so the fuel page stands in for it.
        <FuelScreen
          estimate={estimate}
          tankLitres={tankLitres}
          fillUps={history.fillUps}
          Dial={PreviewDial}
          back={page === 'fuel' ? back : onExit}
          {...buttons}
        />
      ) : (
        <MainScreen
          name="C 200"
          image={require('../../prototype/sedan.png')}
          updatedAt={updatedAt}
          level={fuel.litres}
          capacity={tankLitres}
          rangeKm={fuel.rangeKm}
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
          history={history.odometerReadings}
          capacity={tankLitres}
          close={() => setEntry(undefined)}
          save={(record) => {
            if ('litres' in record) source.addFillUp(record);
            else source.addOdometerReading(record);
            setEntry(undefined);
          }}
        />
      )}
    </SafeAreaView>
  );
}
