import { StyleSheet, Text, View } from 'react-native';
import { assignTrip, cars, deleteUnknownTrip, pending } from '../db/fleet';
import { askToDelete } from './askToDelete';
import { useColors } from './colors';
import { Group, Row } from './rows';
import { clock, date, number } from './trips';
import { t } from '../i18n';

/**
 * The trips whose car wasn't recognised, each with the cars to choose from. Whoever
 * shows it draws it again when the history changes.
 */
export function WaitingTrips() {
  const c = useColors();
  const all = cars();
  const waiting = pending();
  if (!waiting.length) return null;
  return (
    <View style={s.all}>
      <Text style={[s.text, { color: c.text }]}>
        {t('Şu yolculuklarda hangi araçtaydın? Seçene kadar yakıt hesabına katılmazlar.')}
      </Text>
      {waiting.map((trip) => (
        <Group
          key={trip.id}
          title={`${date(trip.startedAt)}, ${clock(trip.startedAt)} · ${number(trip.distanceKm, 1)} km`}
        >
          {all.map((v, i) => (
            <Row
              key={v.id}
              first={i === 0}
              label={v.name}
              opens={false}
              onPress={() => assignTrip(trip.id, v.id)}
            />
          ))}
          <Row
            label={t('Benim aracım değildi, sil')}
            opens={false}
            onPress={() => askToDelete(trip.startedAt, () => deleteUnknownTrip(trip.id))}
          />
        </Group>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  all: { gap: 22 },
  text: { fontSize: 15, lineHeight: 21 },
});
