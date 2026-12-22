import { useState } from 'react';
import { Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { TripsScreen } from './TripsScreen';
import { setTripExcluded, type Drive } from './trips';
import { useTripColors } from './tripStyles';

function sampleTrips(): Drive[] {
  const now = Date.now();
  function drive(
    id: number,
    hoursAgo: number,
    minutes: number,
    distanceKm: number,
    averageMovingKmh: number,
    fuelLitres: number,
  ): Drive {
    const startedAt = now - hoursAgo * 3600000;
    return {
      id,
      startedAt,
      endedAt: startedAt + minutes * 60000,
      distanceKm,
      averageMovingKmh,
      fuelLitres,
      excluded: false,
    };
  }
  return [
    drive(1, 1, 34, 18.4, 36, 1.55),
    drive(2, 4, 45, 62.8, 84, 3.77),
    drive(3, 25, 37, 48.3, 79, 2.9),
    drive(4, 28, 53, 31.7, 40, 2.66),
    drive(5, 51, 64, 36.4, 39, 3.06),
    drive(6, 74, 43, 24.6, 38, 2.07),
  ];
}

export function TripsPreview({ onExit }: { onExit: () => void }) {
  const c = useTripColors();
  const [trips, setTrips] = useState(sampleTrips);
  const [empty, setEmpty] = useState(false);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style="auto" />
      <View style={styles.toolbar}>
        <Text style={{ color: c.muted }}>Örnek veriler</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => setEmpty(!empty)}
          style={styles.toggle}
        >
          <Text style={{ color: c.accent }}>{empty ? 'Örnekleri göster' : 'Boş listeyi göster'}</Text>
        </Pressable>
      </View>
      <TripsScreen
        trips={empty ? [] : trips}
        back={onExit}
        onSetExcluded={(id, excluded) => setTrips((prev) => setTripExcluded(prev, id, excluded))}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap',
    justifyContent: 'space-between', paddingHorizontal: 22,
  },
  toggle: { minHeight: 44, justifyContent: 'center' },
});
