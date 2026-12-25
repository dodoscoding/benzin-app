import { audioRoute, paired, pair, syncRoute, type Route } from './src/vehicle';
import { publish } from './src/widget/publish';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Button, FlatList, StyleSheet, Text, View } from 'react-native';
import { clock, onTripsChanged } from './src/driveTest';
import { listTrips, type SavedTrip } from './src/tracking/store';
import { forceMoving, startTracking, trackingStatus } from './src/tracking/tracker';

import { Garage, GarageImage, savedFinish } from './src/garage/GarageScreen';
import { findCar } from './src/garage/garage';

const STATUS_TEXT = {
  off: 'Takip kapalı',
  limited: 'Konum izni "Her Zaman" olmalı',
  on: 'Takip açık',
};

export default function App() {
  const [garage, openGarage] = useState(false);
  const [finish, setFinish] = useState(savedFinish);
  const [route, setRoute] = useState<Route | null>(null);
  const linked = findCar(paired(route)?.id);
  const chosen = findCar(finish?.id);
  const [simulation, setSimulation] = useState(false);
  const [preview, setPreview] = useState(false);
  const [trips, setTrips] = useState<SavedTrip[]>([]);
  const [status, setStatus] = useState<keyof typeof STATUS_TEXT>('off');
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setTrips(listTrips());
    publish();
    setStatus(await trackingStatus());
  }, []);

  const run = (action: () => Promise<void>) => () => {
    setError('');
    action()
      .then(refresh)
      .catch((e) => setError(String(e)));
  };

  useEffect(() => {
    const update = () => void refresh().catch((e) => setError(String(e)));
    const connect = () => {
      setRoute(syncRoute());
      setFinish(savedFinish());
      update();
    };
    connect();
    const subscription = audioRoute.addListener('changed', connect);
    const stopTrips = onTripsChanged(update);
    const appState = AppState.addEventListener('change', (s) => s === 'active' && connect());
    return () => {
      subscription.remove();
      stopTrips();
      appState.remove();
    };
  }, [refresh]);

  if (garage)
    return (
      <Garage
        initial={finish}
        onExit={() => openGarage(false)}
        onSave={(value) => {
          setFinish(value);
          publish();
          openGarage(false);
        }}
      />
    );
  if (__DEV__ && simulation) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- simulator assets only belong in debug builds
    const { Simulation } = require('./src/simulation/Simulation') as typeof import('./src/simulation/Simulation');
    return <Simulation onExit={() => setSimulation(false)} />;
  }
  const AccessTests = __DEV__
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- exclude private API tests from release bundles
    ? (require('./src/carData/AccessTests') as typeof import('./src/carData/AccessTests')).AccessTests
    : null;
  if (__DEV__ && preview) {
    const { ScreenPreview } =
      // eslint-disable-next-line @typescript-eslint/no-require-imports -- keep demo assets out of release builds
      require('./src/screens/ScreenPreview') as typeof import('./src/screens/ScreenPreview');
    return <ScreenPreview onExit={() => setPreview(false)} />;
  }

  return (
    <View style={styles.screen}>
      <FlatList
        ListHeaderComponent={
          <View style={{ gap: 12, marginBottom: 12 }}>
            <Text style={styles.title}>Sürüş testi</Text>
            {finish && chosen && <GarageImage finish={finish} />}
            <Button
              title={chosen ? chosen.name + ' · ' + chosen.year + ' · Garaj' : 'Garaj'}
              onPress={() => openGarage(true)}
            />
            <Text>
              {route
                ? route.name + ' · ' + route.kind + ' · ' + (linked?.name ?? 'Eşleşmedi')
                : 'Araç eşleştirmek için Bluetooth, CarPlay veya USB ses çıkışını seçin.'}
            </Text>
            {route && finish && (
              <Button
                title={
                  linked?.id === finish.id
                    ? 'Eşleşmeyi kaldır'
                    : (linked ? 'Eşleşmeyi değiştir · ' : 'Eşleştir · ') + chosen?.name
                }
                onPress={() => {
                  const current = audioRoute.current();
                  if (current?.uid !== route.uid) return;
                  pair(current, linked?.id === finish.id ? undefined : finish);
                  setRoute({ ...current });
                  publish();
                }}
              />
            )}
            <Text>{STATUS_TEXT[status]}</Text>
            {error !== '' && <Text style={styles.error}>{error}</Text>}
            <Button title="Takibi başlat" onPress={run(startTracking)} />
            {__DEV__ && (
              <>
                <Button title="Yakıt simülasyonu" onPress={() => setSimulation(true)} />
                {AccessTests && <AccessTests />}
                <Button title="Ekranları dene" onPress={() => setPreview(true)} />
                <Button title="Test: yolculuğu başlat" onPress={run(() => forceMoving(true))} />
                <Button title="Test: yolculuğu bitir" onPress={run(() => forceMoving(false))} />
              </>
            )}
          </View>
        }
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
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: 80, paddingHorizontal: 20, gap: 12, backgroundColor: 'white' },
  title: { fontSize: 24, fontWeight: 'bold' },
  error: { color: 'firebrick' },
  trip: { paddingVertical: 8 },
});
