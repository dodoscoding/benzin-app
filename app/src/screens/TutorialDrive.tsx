import { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { rangeDropped, tripSaved } from '../haptics';
import { useColors } from './colors';
import { number } from './trips';
import type { ExampleProps, TutorialPage } from './Tutorial';
import {
  drivenTo,
  drivePosition,
  driveTravel,
  savedTrip,
  ticksBetween,
  tickTimes,
} from './tutorialExample';

const sedan = require('./cars/sedan.png');
// The road's dashes repeat every DASH points and pass by ROAD points over the whole drive.
const DASH = 56,
  ROAD = 620;

/** Haptics one after the other, so that a fast drag loses none. */
function useHapticQueue() {
  const last = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  return (count: number, play: () => void) => {
    const now = Date.now();
    for (const at of tickTimes(count, now, last.current)) {
      last.current = at;
      timers.current.push(setTimeout(play, at - now));
    }
  };
}

function Drive({ onTried, onSideways }: ExampleProps) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const [position, setPosition] = useState(0);
  const [trip, setTrip] = useState<number | null>(null);
  const at = useRef(0); // the position, also between two renders
  const touch = useRef<{
    id: number | string;
    from: { x: number; y: number };
    start: number;
    sideways: boolean;
  } | null>(null);
  const feel = useHapticQueue();
  const { distance, km } = drivenTo(position);
  const { car, travel } = driveTravel(width);
  const source = Image.resolveAssetSource(sedan);
  const ratio = source?.width && source.height ? source.height / source.width : 826 / 1903;

  const move = (to: number) => {
    feel(ticksBetween(drivenTo(at.current).km, drivenTo(to).km), rangeDropped);
    at.current = to;
    setPosition(to);
  };
  const record = () => {
    const driven = savedTrip(at.current, trip);
    if (driven === null) return;
    setTrip(driven);
    feel(1, tripSaved);
    onTried();
  };
  // Another finger may be on the road too, so look for the one that holds the car.
  const heldIn = ({ nativeEvent }: GestureResponderEvent) =>
    nativeEvent.changedTouches.find((t) => t.identifier === touch.current?.id);
  const release = () => {
    const dragged = touch.current?.sideways;
    touch.current = null;
    if (!dragged) return;
    onSideways(false);
    record();
  };
  const released = (event: GestureResponderEvent) => {
    if (heldIn(event)) release();
  };

  return (
    <View style={s.play}>
      <View
        accessible
        accessibilityLabel={'Tahmini menzil yaklaşık ' + number(km) + ' km'}
        style={s.range}
      >
        <Text style={[s.small, { color: c.muted }]}>Tahmini menzil</Text>
        <Text maxFontSizeMultiplier={1.5} style={[s.number, { color: c.text }]}>
          ~{number(km)}
          <Text style={s.unit}> km</Text>
        </Text>
      </View>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="Arabayı sür"
        accessibilityValue={{
          text: number(distance) + ' km yol, menzil yaklaşık ' + number(km) + ' km',
        }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent }) => {
          const step = nativeEvent.actionName === 'increment' ? 1 : -1;
          // Eighteen steps of 10 km.
          move(drivePosition(at.current, step, 18));
          record();
        }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={s.road}
        // Touch events, as on the tank bar.
        onTouchStart={({ nativeEvent: e }) => {
          release();
          const from = { x: e.pageX, y: e.pageY };
          touch.current = { id: e.identifier, from, start: at.current, sideways: false };
        }}
        onTouchMove={(event) => {
          const held = touch.current,
            e = heldIn(event);
          if (!held || !e) return;
          if (!held.sideways) {
            // Decide once, before the page starts scrolling, which iOS does after about 10 points.
            const across = Math.abs(e.pageX - held.from.x),
              along = Math.abs(e.pageY - held.from.y);
            if (along > 4 && along >= across) return release();
            if (across <= 4) return;
            held.sideways = true;
            onSideways(true);
          }
          move(drivePosition(held.start, e.pageX - held.from.x, travel));
        }}
        onTouchEnd={released}
        onTouchCancel={released}
      >
        <View style={[s.ground, { backgroundColor: c.panel }]}>
          <View style={[s.dashes, { transform: [{ translateX: -((position * ROAD) % DASH) }] }]}>
            {Array.from({ length: Math.ceil(width / DASH) + 1 }, (_, i) => (
              <View key={i} style={[s.dash, { backgroundColor: c.muted }]} />
            ))}
          </View>
        </View>
        {width > 0 && (
          <Image
            source={sedan}
            resizeMode="contain"
            style={[s.car, { width: car, height: car * ratio, left: 22 + position * travel }]}
          />
        )}
      </View>
      {trip === null ? (
        <Text style={[s.text, s.hint, { color: c.muted }]}>Arabayı sağa sürükle</Text>
      ) : (
        <View accessible style={s.saved}>
          <Image
            accessible={false}
            source={require('./icons/road.png')}
            style={{ width: 24, height: 24, tintColor: c.accent }}
          />
          <View style={s.fill}>
            <Text style={[s.text, s.strong, { color: c.text }]}>{number(trip)} km</Text>
            <Text style={[s.small, { color: c.muted }]}>Yolculuk kaydedildi</Text>
          </View>
        </View>
      )}
    </View>
  );
}

export const drivePage: TutorialPage = {
  title: 'Sen sadece sür.',
  text: 'Yolculukların kendiliğinden kaydedilir. Yol aldıkça menzilin azalır.',
  Example: Drive,
};

const s = StyleSheet.create({
  fill: { flex: 1 },
  play: { flexGrow: 1, justifyContent: 'center', gap: 18, paddingVertical: 14 },
  range: { alignItems: 'flex-start' },
  small: { fontSize: 13, lineHeight: 20 },
  text: { fontSize: 15, lineHeight: 21 },
  strong: { fontWeight: '600' },
  number: { fontSize: 62, fontWeight: '600', letterSpacing: -2, fontVariant: ['tabular-nums'] },
  unit: { fontSize: 20, fontWeight: '500', letterSpacing: 0 },
  road: { height: 168, marginHorizontal: -22, overflow: 'hidden' },
  ground: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 42 },
  dashes: { flexDirection: 'row', gap: 30, position: 'absolute', top: 25 },
  dash: { width: 26, height: 3 },
  // The picture looks to the left, and the car drives to the right.
  car: { position: 'absolute', bottom: 37, transform: [{ scaleX: -1 }] },
  hint: { textAlign: 'center', minHeight: 48, paddingTop: 12 },
  saved: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
});
