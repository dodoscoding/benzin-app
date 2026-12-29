import { StyleSheet, Text, View } from 'react-native';
import { assignTrip, cars, fleet, pending } from '../db/fleet';
import { useColors } from './colors';
import { Group, Row } from './rows';
import { clock, date, number } from './trips';
import { t } from '../i18n';

/**
 * The trips whose car isn't known, each with the cars to choose from, and a word about a drive that
 * will need one. Whoever shows it draws it again when the history changes.
 */
export function WaitingTrips() {
  const c = useColors();
  const { active, riding } = fleet();
  const all = cars();
  const waiting = pending();
  if (!waiting.length && riding !== 0) return null;
  return (
    <View style={s.all}>
      {waiting.length > 0 && (
        <Text style={[s.text, { color: c.text }]}>
          {t('Şu yolculuklarda hangi araçtaydın? Seçene kadar yakıt hesabına katılmazlar.')}
        </Text>
      )}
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
            label={t('Başka araç, hesaba katma')}
            opens={false}
            onPress={() => assignTrip(trip.id, active, true)}
          />
        </Group>
      ))}
      {riding === 0 && (
        <Text style={[s.text, { color: c.text }]}>
          {t('Sürüş sürüyor. Park edince araç seç.')}
        </Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  all: { gap: 22 },
  text: { fontSize: 15, lineHeight: 21 },
});
