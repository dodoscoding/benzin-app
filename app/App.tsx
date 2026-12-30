import { useOpening } from './src/screens/useOpening';
import { PopupHost } from './src/popup/PopupHost';
import {
  type ReactNode,
  useCallback,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  Settings,
  Alert,
  AppState,
  Button,
  FlatList,
  Linking,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { clock, onTripsChanged, stationQuestions } from './src/driveTest';
import { listTrips, type SavedTrip } from './src/tracking/store';
import { subscribe, readHistory } from './src/db/history';
import { renameCar } from './src/screens/renameCar';
import type { Sample } from './src/fuel/sampleHistory';
import { MapCredit } from './src/stations/MapCredit';
import {
  notificationTapWaiting,
  onNotificationTapped,
  type NotificationTap,
} from './src/stations/notifications';
import { offerNotifications } from './src/stations/offerNotifications';
import { storedSource } from './src/fuel/storedSource';
import { CarForm } from './src/screens/CarForm';
import { useColors } from './src/screens/colors';
import { SetupScreen } from './src/setup/SetupScreen';
import { CarScreens, type Tap } from './src/screens/CarScreens';
import { deleteAllData } from './src/deleteAllData';
import { autoRead } from './src/liveFuel/auto';
import { followSensors, stopFollowing } from './src/tyreSensors/listen';
import { Intro } from './src/screens/Intro';
import { LocationIntro } from './src/screens/LocationIntro';
import {
  afterDueTap,
  afterWidgetTap,
  openingPage,
  pageAfterFirstCar,
  pageAfterTutorial,
  type Page,
} from './src/screens/pages';
import { allDataDeleted, startedAgain, trackingNotSwitched } from './src/popup/results';
import { receiveCar } from './src/sharedCar/share';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { TabBar, type Tab } from './src/screens/TabBar';
import { RecordsScreen } from './src/screens/RecordsScreen';
import { Tutorial } from './src/screens/Tutorial';
import {
  forceMoving,
  locationNeverAsked,
  needsLocationIntro,
  pauseTracking,
  startTracking,
  startTrackingIfAllowed,
  trackingStatus,
} from './src/tracking/tracker';
import { onPausedChanged, shownPaused } from './src/tracking/pause';

import { FleetScreen, type OpenCar } from './src/screens/FleetScreen';
import { observeVehicle } from './src/tracking/autoVehicle';
import { cars, pending, fleet, removedCars, selectCar } from './src/db/fleet';
import { onLanguageChanged, t } from './src/i18n';
const STATUS_TEXT = {
  off: 'Takip kapalı',
  limited: 'Konum izni “Her Zaman” ve “Kesin Konum” açık olmalı',
  on: 'Takip açık',
} as const;

const garage = {
  readCar: readHistory,
  countRemoved: () => removedCars().length,
};

export default function App() {
  const [testing, setTesting] = useState(() => __DEV__ && Settings.get('FueLLogTest') === 'local');
  let screen = <Dashboard />;
  if (__DEV__ && testing) {
    const { ApiPreview } =
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- exclude local API from release
      require('./src/simulation/ApiPreview') as typeof import('./src/simulation/ApiPreview');
    screen = <ApiPreview onExit={() => setTesting(false)} />;
  }
  // Beside the pages, so that a popup stays when they change.
  return (
    <>
      {screen}
      <PopupHost root />
    </>
  );
}

function Dashboard() {
  const c = useColors();
  const [page, setPage] = useState<Page>(() => openingPage(garage));
  // The tutorial as opened from the main screen, not after the first car.
  const [reopened, setReopened] = useState(false);
  /** What the car's screens open on, when they are reached from another tab. */
  const [startPage, setStartPage] = useState<'main' | 'trips'>('main');
  const [deleting, setDeleting] = useState(false);
  const typed = useRef(false);
  const onTyped = useCallback((value: boolean) => {
    typed.current = value;
  }, []);
  const { opening, onOpened, onBusy, onTapped } = useOpening(page, notificationTapWaiting);
  const [move, setMove] = useState<number>();
  /** The car whose page is open in the garage. */
  const [garageCar, setGarageCar] = useState<OpenCar>();
  const [, redraw] = useState(0);
  useEffect(() => subscribe(() => redraw((n) => n + 1)), []);
  useEffect(() => onLanguageChanged(() => redraw((n) => n + 1)), []);
  const [tap, setTap] = useState<Tap>();
  const [connected, setConnected] = useState<number>();
  /** The tapped widget's car. Apart from `connected`, so that a disconnect doesn't cancel the tap. */
  const [tappedCar, setTappedCar] = useState<number>();
  const switchTo = useCallback((id: number) => {
    setTap(undefined);
    setConnected(undefined);
    setTappedCar(undefined);
    if (fleet().active !== id) selectCar(id);
  }, []);
  const handleConnection = useEffectEvent((id?: number) => {
    if (id && ((page === 'fleet' && !move) || page === 'settings')) switchTo(id);
    else setConnected(id);
  });
  useEffect(() => observeVehicle((id) => handleConnection(id)), []);
  // Only with the app on screen: the Keychain and Bluetooth aren't there for every background start.
  useEffect(() => {
    const read = (state?: string | null) => {
      if (state !== 'active') return stopFollowing();
      void autoRead();
      followSensors();
    };
    read(AppState.currentState);
    const appState = AppState.addEventListener('change', read);
    return () => {
      appState.remove();
      stopFollowing();
    };
  }, []);
  const [busy, setBusy] = useState(false);
  const paused = useSyncExternalStore(onPausedChanged, shownPaused);
  /** Set at once, so that a double tap switches tracking only once. */
  const switching = useRef(false);
  /** Whether a form or another page is open in front of the main screen. */
  const carBusy = useRef(false);
  const onCarBusy = useCallback(
    (value: boolean) => {
      carBusy.current = value;
      onBusy(value);
    },
    [onBusy],
  );
  const [preview, setPreview] = useState<'trips' | Sample>();
  const [trips, setTrips] = useState<SavedTrip[]>([]);
  const [status, setStatus] = useState<keyof typeof STATUS_TEXT>();
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setTrips(listTrips());
    setStatus(await trackingStatus());
    setError('');
  }, []);

  const openCar = useCallback(() => setPage(openingPage(garage)), []);

  const run = (action: () => Promise<void>) => () => {
    setError('');
    action()
      .then(refresh)
      .catch((e) => setError(String(e)));
  };

  useEffect(() => {
    const update = () => void refresh().catch(() => setError(t('Takip durumu okunamadı.')));
    update();
    const stopTrips = onTripsChanged(update);
    const appState = AppState.addEventListener('change', (s) => s === 'active' && update());
    return () => {
      stopTrips();
      appState.remove();
    };
  }, [refresh]);

  const followNotification = useEffectEvent((tapped: NotificationTap) => {
    onTapped();
    if ('papers' in tapped) {
      const next = afterDueTap(page, openingPage(garage), typed.current, tapped.papers);
      // The car isn't switched: its dates are only shown first.
      if (next.papers !== undefined) setTap({ papers: next.papers });
      return setPage(next.page);
    }
    if ('whichCar' in tapped) {
      if (typed.current) return; // what was typed stays, and the main screen shows the question too
      setTap(undefined);
      setMove(undefined);
      setGarageCar(undefined);
      return setPage('fleet');
    }
    const question = stationQuestions.find(tapped.question);
    if (question?.carId) switchTo(question.carId); // the answer is saved for the car on screen
    // Without a car yet, only the card is shown, so that the driver sees which car gets the fuel.
    setTap({ question: question?.carId ? question : undefined });
    openCar();
  });
  useEffect(() => onNotificationTapped((tapped) => followNotification(tapped)), []);

  // The widget opens the app by its URL, which names its car. A URL from elsewhere can do no more
  // than show the main screen or switch between the saved cars.
  const followWidget = useEffectEvent((url: string) => {
    const next = afterWidgetTap(page, openingPage(garage), typed.current, url);
    // Not switched to here, so that an open entry form keeps its car until it is closed.
    if (next.car && !deleting) setTappedCar(next.car);
    return next.page;
  });
  useEffect(() => {
    let mounted = true;
    const tapped = Linking.addEventListener('url', ({ url }) => {
      setPreview(undefined);
      setTap({});
      setPage(followWidget(url));
    });
    // A launch by the widget needs only its car: the app opens on the right page anyway.
    Linking.getInitialURL()
      .then((url) => {
        if (mounted && url) followWidget(url);
      })
      .catch((e) => console.error('Launch URL not read', e));
    return () => {
      mounted = false;
      tapped.remove();
    };
  }, []);

  const readStatus = () => void refresh().catch(() => setError(t('Takip durumu okunamadı.')));
  const startIfAllowed = () =>
    startTrackingIfAllowed()
      .then(readStatus)
      .catch((e) => console.error('Tracking not started', e));
  /** Not when the driver or a tapped notification has opened another page meanwhile. */
  const goFromHere = (to: Page) => setPage((now) => (now === page ? to : now));
  /** The location is explained before iOS may ask for it. */
  const toLocationStep = () => {
    needsLocationIntro()
      .then((needed) => goFromHere(needed ? 'locationIntro' : 'car'))
      .catch((e) => {
        console.error('Location access not read', e);
        goFromHere('car');
      });
  };
  /** As the settings toggle and the main screen switch it. */
  const switchTracking = (on: boolean) => {
    if (switching.current) return;
    startedAgain();
    switching.current = true;
    setBusy(true);
    setError('');
    // iOS may only ask after the explanation.
    const start = async () => {
      if (!(await locationNeverAsked())) return startTracking();
      // Not over what was opened on the car's screens meanwhile.
      if (page !== 'car' || !carBusy.current) {
        setTap(undefined); // or it would open its page again on the way back
        goFromHere('locationIntro');
      }
    };
    void (on ? start() : pauseTracking())
      .then(refresh)
      .catch((e) => {
        console.error('Tracking not switched', e);
        trackingNotSwitched();
      })
      .finally(() => {
        switching.current = false;
        setBusy(false);
      });
  };
  const firstCarSaved = (restored = false) => {
    void startIfAllowed();
    setReopened(false);
    if (pageAfterFirstCar(garage, restored) === 'tutorial') setPage('tutorial');
    else toLocationStep();
  };
  const leaveTutorial = () => {
    const next = pageAfterTutorial(garage, reopened);
    if (next === 'locationStep') toLocationStep();
    else setPage(next);
  };
  const deleteData = () => {
    setDeleting(true);
    void deleteAllData().then((result) => {
      setDeleting(false);
      readStatus();
      // At the root, so that it is there on the welcome screen too.
      allDataDeleted(result);
      setTap(undefined); // also one that came meanwhile, or it would open its page later
      if (result === 'deleted') {
        setPreview(undefined);
        setPage('welcome');
        return;
      }
      setPage('settings'); // to try again
    });
  };
  const leave = () => {
    setPage('debug');
    setTap(undefined);
  };
  // In place of every page: the screens that read the history must be gone before it is deleted,
  // also when a tap on a notification or the widget asks for one meanwhile.
  if (deleting) {
    return (
      <View style={styles.screen}>
        <StatusBar style="dark" />
        <Text accessibilityRole="alert">{t('Siliniyor…')}</Text>
      </View>
    );
  }
  // Setup stands under the welcome screen's curtain, so both are in one place.
  if (page === 'welcome' || page === 'setup') {
    return (
      <Intro
        welcome={page === 'welcome'}
        onStart={() => setPage('setup')}
        onReceive={() => void receiveCar(() => firstCarSaved(true))}
        onTestPage={leave}
      >
        {(covered) => <SetupScreen covered={covered} onTyped={onTyped} onSaved={firstCarSaved} />}
      </Intro>
    );
  }
  if (page === 'tutorial') return <Tutorial reopened={reopened} onLeave={leaveTutorial} />;
  if (page === 'locationIntro') {
    return (
      <LocationIntro
        onDone={() => {
          readStatus();
          setPage('car');
        }}
      />
    );
  }
  /** Away from the car's screens. A tap that opened a form there must not open it again. */
  const leaveCar = (next: Page) => {
    setTap(undefined);
    setStartPage('main');
    setPage(next);
  };
  if (page === 'car') {
    return (
      <CarScreens
        startPage={startPage}
        source={storedSource}
        opening={opening}
        onOpened={onOpened}
        onBusy={onCarBusy}
        activeId={fleet().active}
        onSwitch={switchTo}
        connected={tappedCar ?? connected}
        onFleet={() => {
          setMove(undefined);
          setGarageCar(undefined);
          leaveCar('fleet');
        }}
        waiting={pending().length}
        riding={fleet().riding}
        vehicles={cars()}
        onMove={(trip) => {
          setMove(trip);
          leaveCar('fleet');
        }}
        questions={stationQuestions}
        tap={tap}
        onFillUpTyped={offerNotifications}
        onRename={() => {
          const id = fleet().active;
          const current = readHistory()?.car;
          if (!current) return;
          Alert.prompt(
            t('Araca isim ver'),
            t('Bu isim ana ekranda ve widget’ta görünür.'),
            [
              { text: t('Vazgeç'), style: 'cancel' },
              { text: t('Kaydet'), onPress: (value?: string) => renameCar(id, value) },
            ],
            'plain-text',
            current.name,
          );
        }}
        onEditCar={() => leaveCar('editForm')}
        onSettings={() => leaveCar('settings')}
        onRecords={() => leaveCar('records')}
        tracking={status}
        onAllowLocation={() => leaveCar('locationIntro')}
        onResumeTracking={
          paused ? () => switchTracking(true) : undefined
        }
      />
    );
  }
  const home = () => setPage('car');
  /** A page of its own in the tab bar. */
  const tabbed = (current: Tab, screen: ReactNode) => (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style="auto" />
      <View style={{ flex: 1 }}>{screen}</View>
      <TabBar
        current={current}
        onChange={(tab) => {
          setMove(undefined);
          setGarageCar(undefined);
          if (tab === 'fleet' || tab === 'settings') return setPage(tab);
          setStartPage(tab);
          openCar();
        }}
      />
    </SafeAreaView>
  );
  if (page === 'fleet') {
    const screen = (
      <FleetScreen
        back={openCar}
        add={() => setPage('addCar')}
        edit={(id) => {
          switchTo(id);
          setPage('fleetEdit');
        }}
        move={move}
        car={garageCar}
        onCar={setGarageCar}
      />
    );
    return move ? screen : tabbed('fleet', screen);
  }
  if (page === 'addCar')
    return <SetupScreen adding onTyped={onTyped} onSaved={home} onExit={() => setPage('fleet')} />;
  if (page === 'failed')
    return (
      <View style={styles.screen}>
        <Text>{t('Araç kayıtları okunamadı.')}</Text>
        <Button title={t('Tekrar dene')} onPress={openCar} />
      </View>
    );
  if (page === 'editForm' || page === 'settingsEdit' || page === 'fleetEdit')
    return (
      <CarForm
        key={page}
        onTyped={onTyped}
        onRemoved={openCar}
        onSaved={page === 'fleetEdit' ? () => setPage('fleet') : home}
        onExit={
          page === 'settingsEdit'
            ? () => setPage('settings')
            : page === 'fleetEdit'
              ? () => setPage('fleet')
              : home
        }
      />
    );
  if (page === 'records') return <RecordsScreen back={home} />;
  if (page === 'settings')
    return tabbed(
      'settings',
      <SettingsScreen
        back={openCar}
        onDelete={deleteData}
        edit={() => setPage('settingsEdit')}
        tracking={status}
        error={error}
        busy={busy}
        diagnostics={leave}
        onHelp={() => {
          setReopened(true);
          setPage('tutorial');
        }}
        toggle={() => {
          if (status) switchTracking(status === 'off');
        }}
      />,
    );

  if (__DEV__ && preview && preview !== 'trips') {
    const { MainPreview } =
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- preview only
      require('./src/screens/MainPreview') as typeof import('./src/screens/MainPreview');
    return <MainPreview sample={preview} onExit={() => setPreview(undefined)} />;
  }

  if (__DEV__ && preview === 'trips') {
    const { TripsPreview } =
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- keep demo assets out of release builds
      require('./src/screens/TripsPreview') as typeof import('./src/screens/TripsPreview');
    return <TripsPreview onExit={() => setPreview(undefined)} />;
  }

  return (
    <View style={styles.screen}>
      <StatusBar style="dark" />
      <Button title={t('Ana ekrana dön')} onPress={openCar} />
      <Text style={styles.title}>{t('Sürüş testi')}</Text>
      <Text>{status && t(STATUS_TEXT[status])}</Text>
      {error !== '' && <Text style={styles.error}>{error}</Text>}
      <Button title={t('Takibi başlat')} onPress={run(startTracking)} />
      <Button title={t('Aracım')} onPress={openCar} />
      <Button title={t('Araç bilgileri')} onPress={() => setPage('editForm')} />
      <Button title={t('Ayarlar')} onPress={() => setPage('settings')} />
      {__DEV__ && (
        <>
          <Button
            title="Ana ekranı dene"
            onPress={() =>
              Alert.alert('Örnek veriler', 'Çıkmak için araç adına basılı tut.', [
                { text: 'Normal', onPress: () => setPreview('normal') },
                { text: 'Az yakıt', onPress: () => setPreview('low') },
                { text: t('Dolu depo'), onPress: () => setPreview('full') },
                { text: 'Yeni araç', onPress: () => setPreview('new') },
                { text: t('Vazgeç'), style: 'cancel' },
              ])
            }
          />
          <Button title="Yolculukları dene" onPress={() => setPreview('trips')} />
          <Button title="Test: yolculuğu başlat" onPress={run(() => forceMoving(true))} />
          <Button title="Test: yolculuğu bitir" onPress={run(() => forceMoving(false))} />
        </>
      )}
      <FlatList
        data={trips}
        keyExtractor={(trip) => String(trip.id)}
        ListEmptyComponent={<Text>{t('Henüz yolculuk yok')}</Text>}
        renderItem={({ item }) => (
          <Text style={styles.trip}>
            {clock(item.startedAt)}–{clock(item.endedAt)} · {item.distanceKm.toFixed(1)} km ·{' '}
            {Math.round(item.averageMovingKmh)} {t('km/sa')} · widget{' '}
            {item.widgetSentAt ? clock(item.widgetSentAt) : t('gönderilmedi')}
          </Text>
        )}
      />
      <MapCredit />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    paddingTop: 80,
    paddingHorizontal: 20,
    gap: 12,
    backgroundColor: 'white',
  },
  title: { fontSize: 24, fontWeight: 'bold' },
  error: { color: 'firebrick' },
  trip: { paddingVertical: 8 },
});
