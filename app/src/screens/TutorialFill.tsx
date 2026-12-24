import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  AppState,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
} from 'react-native';
import { pumped } from '../haptics';
import { useColors } from './colors';
import { FILL_FROM, fillState, fillTicks, litresAfter, VOICE_LITRES } from './fillExample';
import { tankDisplay } from './main';
import { Icon } from './MainScreen';
import { TankBar } from './TankBar';
import type { ExampleProps, TutorialPage } from './Tutorial';
import { EXAMPLE } from './tutorialExample';
import { number } from './trips';
import { useHapticQueue } from './useHapticQueue';
import { useReducedMotion } from './useReducedMotion';

type Hold = {
  id: number | string;
  /** The level and the time when the button was pressed. */
  from: number;
  since: number;
  timer?: ReturnType<typeof setInterval>;
};

function Fill({ onTried, onSideways }: ExampleProps) {
  const c = useColors();
  const reduced = useReducedMotion();
  const [litres, setLitres] = useState(FILL_FROM);
  const [down, setDown] = useState(false);
  const at = useRef(FILL_FROM); // the level, also between two renders
  const hold = useRef<Hold | null>(null);
  const feel = useHapticQueue();
  const { full, added, left, empty, level, km } = fillState(litres);

  const pour = (to: number) => {
    const before = at.current;
    if (to <= before) return;
    at.current = to;
    setLitres(to);
    for (const tick of fillTicks(before, to)) feel(1, () => pumped(tick));
    onTried();
  };
  const stop = () => {
    const held = hold.current;
    if (!held) return;
    hold.current = null;
    clearInterval(held.timer);
    pour(litresAfter(held.from, Date.now() - held.since));
    setDown(false);
    onSideways(false);
  };
  const start = (id: number | string) => {
    if (hold.current || at.current >= EXAMPLE.tankLitres) return;
    const held: Hold = {
      id,
      from: at.current,
      since: Date.now(),
    };
    hold.current = held;
    // The clock says how much went in, so a late timer loses no fuel.
    held.timer = setInterval(() => {
      const to = litresAfter(held.from, Date.now() - held.since);
      pour(to);
      if (to >= EXAMPLE.tankLitres) stop();
    }, 50);
    setDown(true);
    // The page must not scroll away under the finger.
    onSideways(true);
  };
  // Only the finger that started the pump stops it. Moving it does not.
  const released = ({ nativeEvent }: GestureResponderEvent) => {
    if (nativeEvent.changedTouches.some((t) => t.identifier === hold.current?.id)) stop();
  };

  // Stops the pump when the app goes to the background. `stop` only uses refs and setters.
  const stopNow = useRef(stop);
  useEffect(() => {
    stopNow.current = stop;
  });
  useEffect(() => {
    const appState = AppState.addEventListener('change', (state) => {
      if (state !== 'active') stopNow.current();
    });
    return () => {
      appState.remove();
      clearInterval(hold.current?.timer);
    };
  }, []);

  // VoiceOver gets a set amount from one activation, without holding.
  const addByVoice = () => {
    if (at.current >= EXAMPLE.tankLitres) return;
    const to = Math.min(EXAMPLE.tankLitres, at.current + VOICE_LITRES);
    pour(to);
    const next = fillState(to);
    AccessibilityInfo.announceForAccessibilityWithOptions(
      [
        next.full ? 'Depo doldu' : null,
        tankDisplay(to, EXAMPLE.tankLitres, !next.full).label,
        next.level,
        'tahmini menzil yaklaşık ' + next.km + ' km',
      ]
        .filter(Boolean)
        .join(', '),
      { queue: true },
    );
  };

  return (
    <View style={s.play}>
      <View accessible>
        <Text style={[s.small, { color: c.muted }]}>Alınan yakıt</Text>
        <Text maxFontSizeMultiplier={1.5} style={[s.number, { color: c.text }]}>
          {added}
        </Text>
      </View>
      <View>
        <TankBar
          litres={litres}
          capacity={EXAMPLE.tankLitres}
          low={false}
          estimated={!full}
          reduced={reduced}
          onSideways={onSideways}
        />
        <View accessible style={s.amounts}>
          <Text style={[s.text, s.strong, { color: c.text }]}>{left}</Text>
          <Text style={[s.text, { color: c.muted }]}>{empty}</Text>
        </View>
      </View>
      <View accessible style={s.fact}>
        <Text style={[s.text, s.strong, { color: c.text }]}>{level}</Text>
        <Text style={[s.text, { color: c.muted }]}>~{number(km)} km</Text>
      </View>
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel={full ? 'Depo doldu' : 'Depoyu doldur'}
        accessibilityHint={full ? undefined : VOICE_LITRES + ' litre ekler'}
        accessibilityState={{ disabled: full }}
        onAccessibilityTap={addByVoice}
        // Touch events, as on the tank bar: a press would let go when the finger moves away.
        onTouchStart={({ nativeEvent }) => start(nativeEvent.identifier)}
        onTouchEnd={released}
        onTouchCancel={released}
        style={[
          s.pump,
          {
            backgroundColor: down ? c.line : c.panel,
            transform: [{ scale: down ? 0.97 : 1 }],
          },
        ]}
      >
        <Icon name={full ? 'ok' : 'pump'} color={c.accent} size={24} />
        <Text style={[s.text, s.strong, { color: c.text }]}>
          {full ? 'Depo doldu' : 'Doldurmak için basılı tut'}
        </Text>
      </View>
    </View>
  );
}

export const fillPage: TutorialPage = {
  title: 'Yakıt alınca gir.',
  text: 'Depoyu tam doldurduğunda seviye kesinleşir. Doldurdukça uygulama aracını tanır.',
  Example: Fill,
};

const s = StyleSheet.create({
  play: { flexGrow: 1, justifyContent: 'center', gap: 16, paddingVertical: 14 },
  small: { fontSize: 13, lineHeight: 20 },
  text: { fontSize: 15, lineHeight: 21, flexShrink: 1 },
  strong: { fontWeight: '600' },
  number: {
    fontSize: 37,
    fontWeight: '600',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
  },
  amounts: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    marginTop: 10,
    marginHorizontal: 4,
  },
  fact: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
  },
  pump: {
    minHeight: 64,
    borderRadius: 32,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
});
