import { Linking, StyleSheet, Text } from 'react-native';

/** The credit that OpenStreetMap asks for in an app that contains its data. */
export function MapCredit() {
  return (
    <Text
      accessibilityRole="link"
      style={styles.credit}
      onPress={() => void Linking.openURL('https://www.openstreetmap.org/copyright')}
    >
      © OpenStreetMap contributors
    </Text>
  );
}

const styles = StyleSheet.create({
  credit: { paddingVertical: 12, marginBottom: 24, fontSize: 12, color: 'dimgray' },
});
