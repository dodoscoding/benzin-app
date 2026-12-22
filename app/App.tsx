import { useCallback, useEffect, useState } from 'react';
import { AppState, Button, FlatList, StyleSheet, Text, View } from 'react-native';
import { clock, onTripsChanged } from './src/driveTest';
import { listTrips, type SavedTrip } from './src/tracking/store';
import { forceMoving, startTracking, trackingStatus } from './src/tracking/tracker';

const STATUS_TEXT = {
  off: 'Takip kapalı',
  limited: 'Konum izni "Her Zaman" olmalı',
  on: 'Takip açık',
};

export default function App() {
  const [preview, setPreview] = useState(false);
  const [trips, setTrips] = useState<SavedTrip[]>([]);
  const [status, setStatus] = useState<keyof typeof STATUS_TEXT>('off');
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    setTrips(listTrips());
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
    update();
    const stopTrips = onTripsChanged(update);
    const appState = AppState.addEventListener('change', (s) => s === 'active' && update());
    return () => {
      stopTrips();
      appState.remove();
    };
  }, [refresh]);

  if (__DEV__ && preview) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports -- keep demo assets out of release builds
    const { TripsPreview } = require('./src/screens/TripsPreview') as typeof import(
      './src/screens/TripsPreview'
    );
    return <TripsPreview onExit={() => setPreview(false)} />;
  }

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Sürüş testi</Text>
      <Text>{STATUS_TEXT[status]}</Text>
      {error !== '' && <Text style={styles.error}>{error}</Text>}
      <Button title="Takibi başlat" onPress={run(startTracking)} />
      {__DEV__ && (
        <>
          <Button title="Yolculukları dene" onPress={() => setPreview(true)} />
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
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: 80, paddingHorizontal: 20, gap: 12, backgroundColor: 'white' },
  title: { fontSize: 24, fontWeight: 'bold' },
  error: { color: 'firebrick' },
  trip: { paddingVertical: 8 },
});
