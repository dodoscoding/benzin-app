import { useState } from 'react';
import { Pressable, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { TripsScreen } from './TripsScreen';
import { setTripExcluded } from './trips';
import { useColors } from './colors';
import { sampleRoute, sampleTrips } from './sampleTrips';

export function TripsPreview({ onExit }: { onExit: () => void }) {
  const c = useColors();
  const [trips, setTrips] = useState(sampleTrips);
  const [empty, setEmpty] = useState(false);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style="auto" />
      <View style={[styles.toolbar, { backgroundColor: c.bg }]}>
        <Text style={{ color: c.muted }}>Örnek veriler</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => setEmpty(!empty)}
          style={styles.toggle}
        >
          <Text style={{ color: c.accent }}>
            {empty ? 'Örnekleri göster' : 'Boş listeyi göster'}
          </Text>
        </Pressable>
      </View>
      <TripsScreen
        trips={empty ? [] : trips}
        readRoute={sampleRoute}
        back={onExit}
        onSetExcluded={(id, excluded) => setTrips((prev) => setTripExcluded(prev, id, excluded))}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    // Over the sky, which goes on above the page.
    zIndex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
  },
  toggle: { minHeight: 44, justifyContent: 'center' },
});
