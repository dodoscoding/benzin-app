import { savedFinish, GarageImage } from '../garage/GarageScreen';
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { Alert, SafeAreaView } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { fuelState } from '../fuel/fuelState';
import type { HistorySource } from '../fuel/historySource';
import type { StationQuestion, StationQuestions } from '../stations/stationQuestions';
import { FuelScreen } from './FuelScreen';
import { MainScreen } from './MainScreen';
import { TripsScreen } from './TripsScreen';
import { EntrySheet } from './EntrySheet';
import { StationCards } from './StationCards';
import { latestTrip } from './main';
import { useColors } from './colors';

const images = {
  sedan: require('./cars/sedan.png'),
  hatchback: require('./cars/hatchback.png'),
  suv: require('./cars/suv.png'),
};

type OpenEntry =
  | { kind: 'reading' }
  | { kind: 'fill'; answers?: { question: StationQuestion; full: boolean | null } };

/** A tapped notification. Without a question when that is closed already. A new object each time. */
export type TappedQuestion = { question?: StationQuestion };

/** The main screen and the pages behind it, for the history of one car. */
export function CarScreens({
  source,
  questions,
  tap,
  onFillUpTyped,
  onSettings,
  onRecords,
  tracking,
  onFleet,
  onMove,
  waiting,
  riding,
  vehicles,
  activeId,
  onSwitch,
  connected,
  onRename,
  onEditCar,
  onExit,
}: {
  source: HistorySource;
  /** Without these, as in the previews, no station question is shown. */
  questions?: StationQuestions;
  tap?: TappedQuestion;
  /** Called after a fill-up was saved that doesn't answer a station question. */
  onFillUpTyped?: () => void;
  /** Without it, as in the previews, "Seviyeyi gir" only says that nothing can be saved. */
  onSettings?: () => void;
  onRecords?: () => void;
  tracking?: 'on' | 'off' | 'limited';
  onFleet?: () => void;
  onMove?: (id: number) => void;
  waiting?: number;
  riding?: number | null;
  activeId?: number;
  onSwitch?: (id: number) => void;
  connected?: number;
  vehicles?: { id: number; name: string }[];
  onRename?: () => void;
  onEditCar?: () => void;
  onExit?: () => void;
}) {
  const c = useColors();
  const finish = useMemo(() => (activeId ? savedFinish(activeId) : undefined), [activeId]);
  const [page, setPage] = useState<'main' | 'fuel' | 'trips'>('main');
  const [entry, setEntry] = useState<OpenEntry>();
  const [handledTap, setHandledTap] = useState<TappedQuestion>();
  if (tap !== handledTap) {
    setHandledTap(tap);
    if (tap) setPage('main');
    if (tap?.question) setEntry({ kind: 'fill', answers: { question: tap.question, full: null } });
  }
  useEffect(() => {
    if (connected && !entry && page === 'main') onSwitch?.(connected);
  }, [connected, entry, page, onSwitch]);
  const history = useSyncExternalStore(source.subscribe, source.read);
  const { estimate, trips, updatedAt } = useMemo(() => fuelState(history), [history]);
  const { fuel } = estimate;
  const { name, bodyType, tankLitres } = history.car;
  const back = () => setPage('main');
  const buttons = {
    onFill: () => setEntry({ kind: 'fill' }),
    onReading: () => setEntry({ kind: 'reading' }),
  };
  const answers = entry?.kind === 'fill' ? entry.answers : undefined;
  const cards = questions && (
    <StationCards
      questions={questions}
      onFill={(question, full) => setEntry({ kind: 'fill', answers: { question, full } })}
    />
  );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style="auto" />
      {page === 'trips' ? (
        <TripsScreen
          onSettings={onSettings}
          tracking={tracking}
          onMove={vehicles && vehicles.length > 1 ? onMove : undefined}
          trips={trips}
          back={back}
          onSetExcluded={source.setNotMyCar}
        />
      ) : page === 'fuel' ? (
        <FuelScreen
          estimate={estimate}
          tankLitres={tankLitres}
          fillUps={history.fillUps}
          back={back}
          {...buttons}
        />
      ) : (
        <MainScreen
          activeId={activeId}
          vehicles={vehicles}
          onSwitch={onSwitch}
          name={name}
          garageImage={finish && <GarageImage key={activeId} finish={finish} shareWithWidget />}
          onSettings={onSettings}
          onRecords={onRecords}
          tracking={tracking}
          onFleet={onFleet}
          fleetNotice={
            waiting
              ? waiting + ' sürüş için araç seç'
              : riding != null && vehicles && vehicles.length > 1
                ? 'Sürüş · ' +
                  (vehicles.find((v) => v.id === riding)?.name ?? 'Park edince araç seç')
                : undefined
          }
          onRename={onRename}
          onEditCar={onEditCar}
          image={images[bodyType]}
          updatedAt={updatedAt}
          fuel={fuel}
          capacity={tankLitres}
          lastTrip={latestTrip(trips)}
          cards={cards}
          onTrips={() => setPage('trips')}
          onFuel={() => setPage('fuel')}
          onEnterLevel={onEditCar ?? (() => Alert.alert('Örnek verilerde seviye girilemez.'))}
          onExitPreview={onExit}
          {...buttons}
        />
      )}
      {entry && (
        <EntrySheet
          kind={entry.kind}
          history={history.odometerReadings}
          capacity={tankLitres}
          time={answers?.question.stoppedAt}
          full={answers?.full}
          close={() => setEntry(undefined)}
          save={(record) => {
            if (!('litres' in record)) return source.addOdometerReading(record);
            if (questions && answers) return questions.addFillUp(answers.question.id, record);
            const problem = source.addFillUp(record);
            if (!problem) onFillUpTyped?.();
            return problem;
          }}
        />
      )}
    </SafeAreaView>
  );
}
