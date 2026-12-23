import { useMemo, useState, useSyncExternalStore } from 'react';
import { SafeAreaView } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { fuelState } from '../fuel/fuelState';
import type { HistorySource } from '../fuel/historySource';
import { FuelScreen } from './FuelScreen';
import { PreviewDial } from './PreviewDial';
import { MainScreen } from './MainScreen';
import { TripsScreen } from './TripsScreen';
import { EntrySheet } from './EntrySheet';
import { latestTrip } from './main';
import { useColors } from './colors';

const images = {
  sedan: require('./cars/sedan.png'),
  hatchback: require('./cars/hatchback.png'),
  suv: require('./cars/suv.png'),
};

/** The main screen and the pages behind it, for the history of one car. */
export function CarScreens({ source, onExit }: { source: HistorySource; onExit: () => void }) {
  const c = useColors();
  const [page, setPage] = useState<'main' | 'fuel' | 'trips'>('main');
  const [entry, setEntry] = useState<'fill' | 'reading'>();
  const history = useSyncExternalStore(source.subscribe, source.read);
  const { estimate, trips, updatedAt } = useMemo(() => fuelState(history), [history]);
  const { fuel } = estimate;
  const { name, bodyType, tankLitres } = history.car;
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
          name={name}
          image={images[bodyType]}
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
          save={(record) =>
            'litres' in record ? source.addFillUp(record) : source.addOdometerReading(record)
          }
        />
      )}
    </SafeAreaView>
  );
}
