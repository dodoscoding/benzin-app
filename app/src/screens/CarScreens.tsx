import { savedFinish, GarageImage } from '../garage/GarageScreen';
import {
  type ComponentRef,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { SafeAreaView, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { fillPreview, litresAt } from '../fuel/fillPreview';
import { fuelState } from '../fuel/fuelState';
import type { HistorySource } from '../fuel/historySource';
import type { StationQuestion, StationQuestions } from '../stations/stationQuestions';
import { FuelScreen, type SavedFill } from './FuelScreen';
import { askToDelete } from './askToDelete';
import { MainScreen } from './MainScreen';
import { OpeningOverlay } from './OpeningOverlay';
import { DriverMap } from '../driverMap/DriverMap';
import { savedPlaces } from '../places/store';
import { OwnPlaces } from './marks';
import { TripsScreen } from './TripsScreen';
import { PlaceTiles } from '../places/PlaceTiles';
import { EntrySheet } from './EntrySheet';
import type { Fill } from './entries';
import { PapersCard } from '../due/PapersCard';
import { PapersScreen } from '../due/PapersScreen';
import { TabBar, type Tab } from './TabBar';
import { StationCards } from './StationCards';
import { TrackingCard } from './TrackingCard';
import { fuelDisplay, latestTrip } from './main';
import type { Opening } from './pages';
import { useColors } from './colors';
import { t } from '../i18n';
import { NO_COLOUR } from '../weather/TopCar';

const images = {
  sedan: require('./cars/sedan.png'),
  hatchback: require('./cars/hatchback.png'),
  suv: require('./cars/suv.png'),
};

type OpenEntry =
  | { kind: 'reading' }
  | { kind: 'level' }
  | { kind: 'edit'; fill: SavedFill }
  | { kind: 'fill'; answers?: { question: StationQuestion; full: boolean | null } };

/**
 * A tapped notification or widget, which shows the main screen, or with `papers` the dates, that
 * car's first. Without a question for the widget, or when the notification's is closed already. A
 * new object each time.
 */
export type Tap = { question?: StationQuestion; papers?: number };

/** What the tab bar can open here. */
export type StartPage = 'main' | 'trips' | 'map';

/** The main screen and the pages behind it, for the history of one car. */
export function CarScreens({
  source,
  questions,
  tap,
  opening,
  onOpened,
  onBusy,
  onFillUpTyped,
  startPage = 'main',
  onSettings,
  onRecords,
  tracking,
  onFleet,
  onMove,
  waiting,
  riding,
  vehicles,
  activeId,
  previewFinish,
  onSwitch,
  connected,
  onRename,
  onEditCar,
  onAllowLocation,
  onResumeTracking,
  onExit,
}: {
  source: HistorySource;
  /** Without these, as in the previews, no station question is shown. */
  questions?: StationQuestions;
  tap?: Tap;
  /** The opening over the main screen. It calls onOpened once it is gone. */
  opening?: Opening;
  onOpened?: () => void;
  /** Says whether a form or another page is open in front of the main screen. */
  onBusy?: (busy: boolean) => void;
  /** Called after a fill-up was saved that doesn't answer a station question. */
  onFillUpTyped?: () => void;
  /** The page it opens on. */
  startPage?: StartPage;
  onSettings?: () => void;
  onRecords?: () => void;
  tracking?: 'on' | 'off' | 'limited';
  onFleet?: () => void;
  onMove?: (id: number) => void;
  waiting?: number;
  riding?: number | null;
  activeId?: number;
  previewFinish?: import('../garage/garage').Finish;
  onSwitch?: (id: number) => void;
  connected?: number;
  vehicles?: { id: number; name: string }[];
  onRename?: () => void;
  onEditCar?: () => void;
  onExit?: () => void;
  /** Opens the explanation. Without it, as in the previews, the card about tracking isn't shown. */
  onAllowLocation?: () => void;
  /** Set while the driver keeps tracking switched off. */
  onResumeTracking?: () => void;
}) {
  const c = useColors();
  const finish = useMemo(
    () => previewFinish ?? (activeId ? savedFinish(activeId) : undefined),
    [activeId, previewFinish],
  );
  const [page, setPage] = useState<StartPage | 'fuel' | 'papers'>(startPage);
  /** Where the map goes back to when it is closed, as it has no tab bar. */
  const [mapFrom, setMapFrom] = useState<StartPage>('main');
  const [entry, setEntry] = useState<OpenEntry>();
  const tankBar = useRef<ComponentRef<typeof View>>(null);
  const [handledTap, setHandledTap] = useState<Tap>();
  /** The car of a tapped reminder, until the dates are opened from the card. */
  const [papersCar, setPapersCar] = useState<number>();
  const [taps, countTaps] = useState(0);
  if (tap !== handledTap) {
    setHandledTap(tap);
    if (tap) setPage(tap.papers === undefined ? 'main' : 'papers');
    if (tap) setPapersCar(tap.papers);
    if (tap) countTaps(taps + 1);
    if (tap?.question) setEntry({ kind: 'fill', answers: { question: tap.question, full: null } });
  }
  useEffect(() => {
    if (connected && !entry) onSwitch?.(connected);
  }, [connected, entry, page, onSwitch]);
  const busy = page !== 'main' || entry !== undefined;
  useEffect(() => onBusy?.(busy), [busy, onBusy]);
  const history = useSyncExternalStore(source.subscribe, source.read);
  const { estimate, trips, updatedAt } = useMemo(() => fuelState(history), [history]);
  const placed = useMemo(
    () => (page === 'trips' && source.withPlaces?.(trips)) || trips,
    [page, source, trips],
  );
  const unknown = useMemo(() => {
    void history; // read again whenever anything changes
    const all = (page === 'trips' && source.unknownTrips?.()) || [];
    return source.withPlaces?.(all) ?? all;
  }, [page, source, history]);
  const ownPlaces = useMemo(() => {
    void trips; // read again whenever these change, as PlaceTiles does
    return (page === 'trips' || page === 'map') && source.withPlaces ? savedPlaces() : [];
  }, [page, source, trips]);
  const { fuel } = estimate;
  const { name, bodyType, tankLitres } = history.car;
  const look = useMemo(
    () => ({ color: finish?.color ?? NO_COLOUR, bodyType }),
    [finish, bodyType],
  );
  const preview = useCallback(
    (fill: Fill, levelBefore?: number) => fillPreview(history, fill, levelBefore),
    [history],
  );
  const litresThen = useCallback((time: number) => litresAt(history, time), [history]);
  const back = () => setPage('main');
  const tabs: Partial<Record<Tab, () => void>> = {
    main: back,
    trips: () => setPage('trips'),
    // The previews have no position and no places.
    ...(source.withPlaces && {
      map: () => {
        setMapFrom(page === 'trips' ? 'trips' : 'main');
        setPage('map');
      },
    }),
    ...(onFleet && { fleet: onFleet }),
    ...(onSettings && { settings: onSettings }),
  };
  const buttons = {
    onFill: () => setEntry({ kind: 'fill' }),
    onReading: () => setEntry({ kind: 'reading' }),
  };
  const answers = entry?.kind === 'fill' ? entry.answers : undefined;
  const { changeFillUp, removeFillUp } = source;
  const cards = (
    <>
      {onAllowLocation && <TrackingCard onAllow={onAllowLocation} />}
      {questions && (
        <StationCards
          questions={questions}
          onFill={(question, full) => setEntry({ kind: 'fill', answers: { question, full } })}
        />
      )}
      {activeId !== undefined && (
        <PapersCard
          carId={activeId}
          onOpen={() => {
            setPapersCar(undefined);
            setPage('papers');
          }}
        />
      )}
    </>
  );
  // The map lies under the clock and the home indicator.
  const Frame = page === 'map' ? View : SafeAreaView;
  const screens = (
    <Frame style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style="auto" />
      {page === 'trips' ? (
        <OwnPlaces.Provider value={ownPlaces}>
          <TripsScreen
            onSettings={onSettings}
            tracking={tracking}
            onMove={vehicles && vehicles.length > 1 ? onMove : undefined}
            unknown={unknown}
            places={source.withPlaces && trips.length ? <PlaceTiles trips={trips} /> : undefined}
            trips={placed}
            carId={activeId}
            vehicles={vehicles}
            onSwitch={onSwitch}
            readRoute={source.readRoute}
            onReading={buttons.onReading}
            onSetExcluded={source.setNotMyCar}
          />
        </OwnPlaces.Provider>
      ) : page === 'map' ? (
        <DriverMap
          trips={trips}
          readRoute={source.readRoute}
          places={ownPlaces}
          rangeKm={fuel?.rangeKm}
          look={{ ...look, carId: activeId }}
          onFill={buttons.onFill}
          back={() => setPage(mapFrom)}
        />
      ) : page === 'papers' && activeId !== undefined ? (
        // A tapped reminder starts it again: at the top, and without another date's sheet over it.
        <PapersScreen key={taps} carId={activeId} tapped={papersCar} back={back} />
      ) : page === 'fuel' ? (
        <FuelScreen
          estimate={estimate}
          tankLitres={tankLitres}
          fillUps={history.fillUps}
          onEdit={
            changeFillUp && removeFillUp ? (fill) => setEntry({ kind: 'edit', fill }) : undefined
          }
          back={back}
          onEnterLevel={() => setEntry({ kind: 'level' })}
          {...buttons}
        />
      ) : (
        <MainScreen
          activeId={activeId}
          vehicles={vehicles}
          onSwitch={onSwitch}
          name={name}
          garageImage={
            finish &&
            ((road, onMirrored, onFailed) => (
              <GarageImage
                key={activeId}
                finish={finish}
                savedCar={!previewFinish}
                opening={!!opening && !!onOpened}
                road={road}
                onMirrored={onMirrored}
                fallback={null}
                onFailed={onFailed}
              />
            ))
          }
          onRecords={onRecords}
          onFleet={onFleet}
          fleetNotice={
            waiting
              ? t('{n} sürüş için araç seç', { n: waiting })
              : riding === 0
                ? t('Sürüş · {car}', { car: t('Belirsiz') })
                : riding != null && vehicles && vehicles.length > 1
                ? t('Sürüş · {car}', {
                    car: vehicles.find((v) => v.id === riding)?.name ?? name,
                  })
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
          onEnterLevel={() => setEntry({ kind: 'level' })}
          onResumeTracking={onResumeTracking}
          onExitPreview={onExit}
          tankRef={opening ? tankBar : undefined}
          {...buttons}
        />
      )}
      {(page === 'main' || page === 'trips') && (
        <TabBar
          current={page}
          available={Object.keys(tabs) as Tab[]}
          onChange={(tab) => tabs[tab]?.()}
        />
      )}
      {/* One for all, as iOS drops a modal that opens while another one closes. */}
      {entry && (
        <EntrySheet
          capacity={tankLitres}
          history={history.odometerReadings}
          close={() => setEntry(undefined)}
          {...(entry.kind === 'edit'
            ? {
                kind: 'fill',
                initialValue: entry.fill.litres,
                time: entry.fill.time,
                full: entry.fill.full,
                save: (record) =>
                  'litres' in record ? changeFillUp!(entry.fill.id, record) : 'notFound',
                remove: () =>
                  askToDelete(entry.fill.time, () => {
                    removeFillUp!(entry.fill.id);
                    setEntry(undefined);
                  }),
              }
            : {
                kind: entry.kind === 'level' ? 'fill' : entry.kind,
                levelFirst: entry.kind === 'level',
                // A question at a station is about a fill-up only.
                saveLevel: answers
                  ? undefined
                  : (level, time) => !source.addLevelReading({ time, level }),
                fuelNow: fuel,
                preview,
                litresAt: litresThen,
                time: answers?.question.stoppedAt,
                full: answers?.full,
                save: (record, levelBefore) => {
                  if ('level' in record) return source.addLevelReading(record);
                  if ('km' in record) return source.addOdometerReading(record);
                  if (questions && answers) return questions.addFillUp(answers.question.id, record);
                  const problem = source.addFillUp(record, levelBefore);
                  if (!problem) onFillUpTyped?.();
                  return problem;
                },
              })}
        />
      )}
    </Frame>
  );
  // Beside the screens, not inside them, so that it covers the status bar too.
  return (
    <>
      {screens}
      {opening && onOpened && (
        <OpeningOverlay
          // Starts afresh once the app is seen: with that moment's level, frames and time limit.
          key={opening}
          waiting={opening === 'waiting'}
          returning={opening === 'returning'}
          bar={tankBar}
          litres={fuel?.litres ?? null}
          capacity={tankLitres}
          low={fuelDisplay(fuel, tankLitres).low}
          onDone={onOpened}
        />
      )}
    </>
  );
}
