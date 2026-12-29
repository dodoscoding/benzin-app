import { Pressable, StyleSheet, View } from 'react-native';
import { t } from '../i18n';
import type { Position } from '../tracking/trip';
import { useColors } from './colors';
import { Icon } from './MainScreen';
import { placeName } from './places';
import { EndMark, pressed, Txt } from './tripParts';
import { clock, duration, number, road, timeline, timeText, type Drive, type Stop } from './trips';

/** Where the car stood, and when. */
function StopRow({ stop, first, last }: { stop: Stop; first: boolean; last: boolean }) {
  const c = useColors();
  const { place, arrived, left } = stop;
  const name = placeName(place) ?? (first ? t('Başlangıç') : last ? t('Varış') : t('Durak'));
  const times = [arrived, left].filter((time) => time !== undefined).map(clock);
  return (
    <View accessible style={s.row}>
      <View style={s.rail}>
        <View style={[s.line, { backgroundColor: first ? 'transparent' : c.accent }]} />
        <EndMark arrival={last} color={c.accent} />
        <View style={[s.line, { backgroundColor: last ? 'transparent' : c.accent }]} />
      </View>
      <View style={s.stop}>
        <Txt kind="heading" color={c.text} style={s.place}>
          {name}
        </Txt>
        <Txt kind="small" color={c.muted}>
          {times.join(' – ')}
          {arrived !== undefined && left !== undefined && ' · ' + timeText(left - arrived)}
        </Txt>
      </View>
    </View>
  );
}

function DriveRow({ trip, onOpen }: { trip: Drive; onOpen: () => void }) {
  const c = useColors();
  const facts = [
    duration(trip),
    trip.excluded ? t('Başka araç') : number(trip.fuelLitres, 1) + ' L',
    trip.id === null ? t('Sürüş sürüyor') : road(trip),
  ].join(' · ');
  const color = trip.excluded ? c.muted : c.accent;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        `${number(trip.distanceKm, 1)} km`,
        facts,
        trip.excluded && t('yakıt hesabı dışında'),
      ]
        .filter(Boolean)
        .join(', ')}
      accessibilityHint={t('Yolculuk ayrıntılarını açar')}
      onPress={onOpen}
      style={(p) => [s.row, pressed(p)]}
    >
      <View style={s.rail}>
        <View style={[s.line, { backgroundColor: color }]} />
      </View>
      <View style={[s.drive, { backgroundColor: c.bg }]}>
        <Icon name="car" color={color} size={24} />
        <View style={s.flex}>
          <Txt
            kind="button"
            color={trip.excluded ? c.muted : c.text}
            style={[s.km, trip.excluded && { textDecorationLine: 'line-through' }]}
          >
            {number(trip.distanceKm, 1)} km
          </Txt>
          <Txt kind="small" color={c.muted}>
            {facts}
          </Txt>
        </View>
        <Icon name="next" color={c.muted} size={17} />
      </View>
    </Pressable>
  );
}

/** One day from its first start to its last arrival, with each drive to open. */
export function DayTimeline({
  trips,
  routeOf,
  onOpen,
}: {
  trips: readonly Drive[];
  routeOf: (trip: Drive) => readonly Position[];
  onOpen: (trip: Drive) => void;
}) {
  const c = useColors();
  const moments = timeline(trips, (trip) => {
    const route = routeOf(trip);
    return { start: route[0], end: route[route.length - 1] };
  });
  return (
    <View style={[s.card, { backgroundColor: c.panel }]}>
      {moments.map((moment, i) =>
        'stop' in moment ? (
          <StopRow
            key={i}
            stop={moment.stop}
            first={moment.stop.arrived === undefined}
            last={moment.stop.left === undefined}
          />
        ) : (
          <DriveRow key={i} trip={moment.drive} onOpen={() => onOpen(moment.drive)} />
        ),
      )}
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: 22, paddingVertical: 8, paddingRight: 12 },
  row: { flexDirection: 'row' },
  rail: { width: 50, alignItems: 'center' },
  line: { flex: 1, width: 5 },
  stop: { flex: 1, paddingVertical: 9 },
  place: { fontSize: 18, lineHeight: 24 },
  drive: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 16,
    paddingVertical: 11,
    paddingHorizontal: 14,
  },
  km: { fontSize: 17 },
  flex: { flex: 1 },
});
