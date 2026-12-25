import { useOpening } from './src/screens/useOpening';
import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import { Settings, Alert, AppState, Button, FlatList, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { clock, onTripsChanged, stationQuestions } from './src/driveTest';
import { listTrips, type SavedTrip } from './src/tracking/store';
import { subscribe, readHistory, saveCar } from './src/db/history';
import type { Sample } from './src/fuel/sampleHistory';
import { MapCredit } from './src/stations/MapCredit';
import { onQuestionTapped, questionTapWaiting } from './src/stations/notifications';
import { offerNotifications } from './src/stations/offerNotifications';
import { storedSource } from './src/fuel/storedSource';
import { CarForm } from './src/screens/CarForm';
import { CarScreens, type Tap } from './src/screens/CarScreens';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { RecordsScreen } from './src/screens/RecordsScreen';
import { stopTracking, forceMoving, startTracking, trackingStatus } from './src/tracking/tracker';

import { FleetScreen } from './src/screens/FleetScreen';
import { observeVehicle } from './src/tracking/autoVehicle';
import { cars, pending, fleet, selectCar } from './src/db/fleet';
const STATUS_TEXT = {
  off: 'Takip kapalı',
  limited: 'Konum izni "Her Zaman" olmalı',
  on: 'Takip açık',
};

function firstPage() {
  try {
    return readHistory() ? ('car' as const) : ('setup' as const);
  } catch {
    return 'failed' as const;
  }
}

export default function App() {
  const [testing, setTesting] = useState(
    () => __DEV__ && Settings.get('FueLLogTest') === 'local',
  );
  if (__DEV__ && testing) {
    const { ApiPreview } =
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- exclude local API from release
      require('./src/simulation/ApiPreview') as typeof import('./src/simulation/ApiPreview');
    return <ApiPreview onExit={() => setTesting(false)} />;
  }
  return <Dashboard />;
}

function Dashboard() {
  const [page, setPage] = useState<
    | 'car'
    | 'fleet'
    | 'addCar'
    | 'settingsEdit'
    | 'setup'
    | 'editForm'
    | 'settings'
    | 'records'
    | 'debug'
    | 'failed'
  >(firstPage);
  const { opening, onOpened, onBusy, onTapped } = useOpening(
    page === 'car' ? page : undefined,
    questionTapWaiting,
  );
  const [move, setMove] = useState<number>();
  const [, redraw] = useState(0);
  useEffect(() => subscribe(() => redraw((n) => n + 1)), []);
  const [tap, setTap] = useState<Tap>();
  const [connected, setConnected] = useState<number>();
  const switchTo = useCallback((id: number) => {
    setTap(undefined);
    setConnected(undefined);
    if (fleet().active !== id) selectCar(id);
  }, []);
  const handleConnection = useEffectEvent((id?: number) => {
    if (id && ((page === 'fleet' && !move) || page === 'settings')) switchTo(id);
    else setConnected(id);
  });
  useEffect(() => observeVehicle((id) => handleConnection(id)), []);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<'trips' | Sample>();
  const [trips, setTrips] = useState<SavedTrip[]>([]);
  const [status, setStatus] = useState<keyof typeof STATUS_TEXT>();
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setTrips(listTrips());
    setStatus(await trackingStatus());
    setError('');
  }, []);

  const openCar = useCallback(() => setPage(firstPage()), []);

  const run = (action: () => Promise<void>) => () => {
    setError('');
    action()
      .then(refresh)
      .catch((e) => setError(String(e)));
  };

  useEffect(() => {
    const update = () => void refresh().catch(() => setError('Takip durumu okunamadı.'));
    update();
    const stopTrips = onTripsChanged(update);
    const appState = AppState.addEventListener('change', (s) => s === 'active' && update());
    return () => {
      stopTrips();
      appState.remove();
    };
  }, [refresh]);

  useEffect(
    () =>
      onQuestionTapped((id) => {
        onTapped();
        setTap({ question: stationQuestions.find(id) });
        openCar();
      }),
    [openCar, onTapped],
  );

  const leave = () => {
    setPage('debug');
    setTap(undefined);
  };
  if (page === 'car') {
    return (
      <CarScreens
        source={storedSource}
        opening={opening}
        onOpened={onOpened}
        onBusy={onBusy}
        activeId={fleet().active}
        onSwitch={switchTo}
        connected={connected}
        onFleet={() => {
          setTap(undefined);
          setMove(undefined);
          setPage('fleet');
        }}
        waiting={pending().length}
        riding={fleet().riding}
        vehicles={cars()}
        onMove={(trip) => {
          setTap(undefined);
          setMove(trip);
          setPage('fleet');
        }}
        questions={stationQuestions}
        tap={tap}
        onFillUpTyped={offerNotifications}
        onRename={() => {
          const id = fleet().active;
          const current = readHistory()?.car;
          if (!current) return;
          Alert.prompt(
            'Araca isim ver',
            'Bu isim ana ekranda ve widget’ta görünür.',
            [
              { text: 'Vazgeç', style: 'cancel' },
              {
                text: 'Kaydet',
                onPress: (value?: string) => {
                  if (id !== fleet().active)
                    return Alert.alert('Aktif araç değişti. Lütfen tekrar dene.');
                  if (!value?.trim()) return Alert.alert('Araç adı boş olamaz.');
                  try {
                    if (saveCar({ ...current, name: value.trim() }, true))
                      Alert.alert('İsim kaydedilemedi.');
                  } catch {
                    Alert.alert('İsim kaydedilemedi.');
                  }
                },
              },
            ],
            'plain-text',
            current.name,
          );
        }}
        onEditCar={() => {
          setTap(undefined); // else it opens its form again on the way back
          setPage('editForm');
        }}
        onSettings={() => {
          setTap(undefined);
          setPage('settings');
        }}
        onRecords={() => {
          setTap(undefined);
          setPage('records');
        }}
        tracking={status}
      />
    );
  }
  const home = () => setPage('car');
  if (page === 'fleet')
    return <FleetScreen back={openCar} add={() => setPage('addCar')} move={move} />;
  if (page === 'addCar') return <CarForm adding onSaved={home} onExit={() => setPage('fleet')} />;
  if (page === 'failed')
    return (
      <View style={styles.screen}>
        <Text>Araç kayıtları okunamadı.</Text>
        <Button title="Tekrar dene" onPress={openCar} />
      </View>
    );
  if (page === 'setup' || page === 'editForm' || page === 'settingsEdit')
    return (
      <CarForm
        onSaved={home}
        onExit={
          page === 'setup' ? undefined : page === 'settingsEdit' ? () => setPage('settings') : home
        }
      />
    );
  if (page === 'records') return <RecordsScreen back={home} />;
  if (page === 'settings')
    return (
      <SettingsScreen
        back={home}
        edit={() => setPage('settingsEdit')}
        tracking={status}
        error={error}
        busy={busy}
        diagnostics={leave}
        toggle={() => {
          if (!status || busy) return;
          setBusy(true);
          setError('');
          const start = status === 'off';
          void (start ? startTracking() : stopTracking())
            .then(refresh)
            .catch(() =>
              setError('Takip değiştirilemedi. Konum izinlerini kontrol edip tekrar dene.'),
            )
            .finally(() => setBusy(false));
        }}
      />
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
      <Button title="Ana ekrana dön" onPress={openCar} />
      <Text style={styles.title}>Sürüş testi</Text>
      <Text>{status && STATUS_TEXT[status]}</Text>
      {error !== '' && <Text style={styles.error}>{error}</Text>}
      <Button title="Takibi başlat" onPress={run(startTracking)} />
      <Button title="Aracım" onPress={openCar} />
      <Button title="Araç bilgileri" onPress={() => setPage('editForm')} />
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
