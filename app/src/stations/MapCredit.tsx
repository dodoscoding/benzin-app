import { StyleSheet, Text, View } from 'react-native';
import { openPage } from '../popup/links';

/** The credits of the lists that the app contains. OpenStreetMap and GeoNames ask for theirs. */
export function MapCredit() {
  return (
    <View style={styles.credits}>
      <Text
        accessibilityRole="link"
        style={styles.credit}
        onPress={() => openPage('https://www.openstreetmap.org/copyright')}
      >
        © OpenStreetMap contributors
      </Text>
      <Text
        accessibilityRole="link"
        style={styles.credit}
        onPress={() => openPage('https://www.geonames.org')}
      >
        © GeoNames (CC BY 4.0)
      </Text>
      <Text
        accessibilityRole="link"
        style={styles.credit}
        onPress={() => openPage('https://overturemaps.org')}
      >
        Overture Maps Foundation (CDLA-Permissive-2.0)
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  credits: { alignItems: 'center', marginBottom: 24 },
  credit: { paddingVertical: 6, fontSize: 12, color: 'dimgray' },
});
