import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  Button,
  FlatList,
  Linking,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { clock, onTripsChanged, stationQuestions } from './src/driveTest';
import { listTrips, type SavedTrip } from './src/tracking/store';
import { deleteAllData } from './src/deleteAllData';
import { readHistory } from './src/db/history';
import type { Sample } from './src/fuel/sampleHistory';
import { MapCredit } from './src/stations/MapCredit';
import { onQuestionTapped } from './src/stations/notifications';
import { offerNotifications } from './src/stations/offerNotifications';
import { storedSource } from './src/fuel/storedSource';
import { CarForm } from './src/screens/CarForm';
import { CarScreens, type Tap } from './src/screens/CarScreens';
import { LocationIntro } from './src/screens/LocationIntro';
import { MESSAGES } from './src/screens/entries';
import {
  openingPage,
  pageAfterCarForm,
  pageAfterWidgetTap,
  playsOpening,
  startStep,
  type Page,
} from './src/screens/pages';
import { reportDeletion, SettingsScreen } from './src/screens/SettingsScreen';
import { WelcomeScreen } from './src/screens/WelcomeScreen';
import {
  forceMoving,
  locationNeverAsked,
  needsLocationIntro,
  startTracking,
  startTrackingIfAllowed,
  trackingStatus,
} from './src/tracking/tracker';

const STATUS_TEXT = {
  off: 'Takip kapalı',
  limited: 'Konum izni “Her Zaman” ve “Kesin Konum” açık olmalı',
  on: 'Takip açık',
};

export default function App() {
  const [first] = useState(() => openingPage(readHistory));
  // 'levelForm' is the car form as opened from the main screen, which it returns to.
  const [page, setPage] = useState<Page>(first.page);
  // The one place that decides to play the opening. Leaving the main screen ends it for good.
  const [opening, setOpening] = useState(() => playsOpening(first.page));
  if (opening && page !== 'car') setOpening(false);
  const typed = useRef(false);
  const onTyped = useCallback((value: boolean) => {
    typed.current = value;
  }, []);
  const [tap, setTap] = useState<Tap>();
  const [preview, setPreview] = useState<'trips' | Sample>();
  const [trips, setTrips] = useState<SavedTrip[]>([]);
  const [status, setStatus] = useState<keyof typeof STATUS_TEXT>('off');
  const [error, setError] = useState(first.error);
  const [deleting, setDeleting] = useState(false);

  const refresh = useCallback(async () => {
    setTrips(listTrips());
    setStatus(await trackingStatus());
  }, []);

  const openCar = useCallback(() => {
    const opening = openingPage(readHistory);
    if (opening.error) setError(opening.error);
    setPage(opening.page);
  }, []);

  const run = (action: () => Promise<void>) => () => {
    setError('');
    action()
      .then(refresh)
      .catch((e) => setError(String(e)));
  };

  // Also whenever the test page comes up: saving a car starts tracking while another page is shown.
  useEffect(() => {
    const update = () => void refresh().catch((e) => setError(String(e)));
    if (page === undefined) update();
    const stopTrips = onTripsChanged(update);
    const appState = AppState.addEventListener('change', (s) => s === 'active' && update());
    return () => {
      stopTrips();
      appState.remove();
    };
  }, [page, refresh]);

  useEffect(
    () =>
      onQuestionTapped((id) => {
        setTap({ question: stationQuestions.find(id) });
        openCar();
      }),
    [openCar],
  );

  // The widget opens the app by its URL. The URL is not read, so one from elsewhere can only show
  // the main screen too. A launch by it needs nothing more: the app opens there anyway.
  useEffect(() => {
    const tapped = Linking.addEventListener('url', () => {
      const opening = openingPage(readHistory);
      if (opening.error) setError(opening.error);
      setPreview(undefined);
      setTap({});
      setPage((current) => pageAfterWidgetTap(current, opening.page, typed.current));
    });
    return () => tapped.remove();
  }, []);

  const startFromTestPage = async () => {
    const step = startStep(readHistory(), await locationNeverAsked());
    if (step === 'needsCar') setError(MESSAGES.noCar);
    else if (step === 'explain') setPage('locationIntro');
    else await startTracking();
  };
  const leave = () => {
    setPage(undefined);
    setTap(undefined);
  };
  const deleteData = () => {
    setDeleting(true);
    void deleteAllData().then((result) => {
      setDeleting(false);
      void refresh().catch((e) => setError(String(e)));
      if (result === 'deleted') {
        setError('');
        setTap(undefined);
        setPreview(undefined);
        setPage('welcome');
        return;
      }
      setPage('settings'); // to try again
      reportDeletion(result);
    });
  };
  // In place of every page: the screens that read the history must be gone before it is deleted,
  // also when a tap on a notification or the widget asks for one meanwhile.
  if (deleting) {
    return (
      <View style={styles.screen}>
        <StatusBar style="dark" />
        <Text accessibilityRole="alert">Siliniyor…</Text>
      </View>
    );
  }
  if (page === 'welcome') {
    return <WelcomeScreen onStart={() => setPage('carForm')} onTestPage={leave} />;
  }
  if (page === 'car') {
    return (
      <CarScreens
        source={storedSource}
        questions={stationQuestions}
        tap={tap}
        onOpened={opening ? () => setOpening(false) : undefined}
        onFillUpTyped={offerNotifications}
        onAllowLocation={() => {
          setTap(undefined); // as below
          setPage('locationIntro');
        }}
        onEnterLevel={() => {
          setTap(undefined); // else it opens its form again on the way back
          setPage('levelForm');
        }}
        onExit={leave}
      />
    );
  }
  if (page === 'carForm' || page === 'levelForm') {
    const onExit = () => {
      const next = pageAfterCarForm(page, readHistory());
      if (next) setPage(next);
      else leave();
    };
    const onSaved = (firstCar: boolean) => {
      startTrackingIfAllowed().catch((e) => console.error('Tracking not started', e));
      if (!firstCar) return setPage('car');
      needsLocationIntro()
        .then((needed) => setPage(needed ? 'locationIntro' : 'car'))
        .catch((e) => {
          console.error('Location access not read', e);
          setPage('car');
        });
    };
    return <CarForm onSaved={onSaved} onExit={onExit} onTyped={onTyped} />;
  }
  if (page === 'locationIntro') return <LocationIntro onDone={() => setPage('car')} />;

  if (page === 'settings') return <SettingsScreen onDelete={deleteData} onExit={leave} />;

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
      <Text style={styles.title}>Sürüş testi</Text>
      <Text>{STATUS_TEXT[status]}</Text>
      {error !== '' && <Text style={styles.error}>{error}</Text>}
      <Button title="Takibi başlat" onPress={run(startFromTestPage)} />
      <Button title="Aracım" onPress={openCar} />
      <Button title="Araç bilgileri" onPress={() => setPage('carForm')} />
      <Button title="Ayarlar" onPress={() => setPage('settings')} />
      {__DEV__ && (
        <>
          <Button
            title="Ana ekranı dene"
            onPress={() =>
              Alert.alert('Örnek veriler', 'Çıkmak için araç adına basılı tut.', [
                { text: 'Normal', onPress: () => setPreview('normal') },
                { text: 'Az yakıt', onPress: () => setPreview('low') },
                { text: 'Dolu depo', onPress: () => setPreview('full') },
                { text: 'Yeni araç', onPress: () => setPreview('new') },
                { text: 'Vazgeç', style: 'cancel' },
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
        ListEmptyComponent={<Text>Henüz yolculuk yok</Text>}
        renderItem={({ item }) => (
          <Text style={styles.trip}>
            {clock(item.startedAt)}–{clock(item.endedAt)} · {item.distanceKm.toFixed(1)} km ·{' '}
            {Math.round(item.averageMovingKmh)} km/sa · widget{' '}
            {item.widgetSentAt ? clock(item.widgetSentAt) : 'gönderilmedi'}
          </Text>
        )}
      />
      <MapCredit />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: 80, paddingHorizontal: 20, gap: 12, backgroundColor: 'white' },
  title: { fontSize: 24, fontWeight: 'bold' },
  error: { color: 'firebrick' },
  trip: { paddingVertical: 8 },
});
