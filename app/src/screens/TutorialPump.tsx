import { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { useColors } from './colors';
import { Icon } from './MainScreen';
import { filledShare } from './tutorialExample';

type Hold = {
  id: number | string;
  /** The level and the time when the button was pressed. */
  from: number;
  since: number;
  timer?: ReturnType<typeof setInterval>;
};

/** The pump button: the tank fills for as long as it is held. */
export function TutorialPump({
  full,
  level,
  onPour,
  onHold,
  onVoice,
}: {
  full: boolean;
  /** The share of the tank that is full now, also between two renders. */
  level: () => number;
  onPour: (to: number) => void;
  onHold: (down: boolean) => void;
  /** One VoiceOver activation, which can't hold. */
  onVoice: () => void;
}) {
  const c = useColors();
  const [down, setDown] = useState(false);
  const hold = useRef<Hold | null>(null);

  const stop = () => {
    const held = hold.current;
    if (!held) return;
    hold.current = null;
    clearInterval(held.timer);
    onPour(filledShare(held.from, Date.now() - held.since));
    setDown(false);
    onHold(false);
  };
  const start = (id: number | string) => {
    if (hold.current || full) return;
    const held: Hold = { id, from: level(), since: Date.now() };
    hold.current = held;
    // The clock says how much went in, so a late timer loses no fuel.
    held.timer = setInterval(() => {
      const to = filledShare(held.from, Date.now() - held.since);
      onPour(to);
      if (to >= 1) stop();
    }, 50);
    setDown(true);
    onHold(true);
  };
  // Only the finger that started the pump stops it.
  const released = ({ nativeEvent }: GestureResponderEvent) => {
    if (nativeEvent.changedTouches.some((t) => t.identifier === hold.current?.id)) stop();
  };

  // Stops the pump when the app goes to the background.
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

  return (
    <View
      accessible
      accessibilityRole="button"
      accessibilityLabel={full ? 'Depo doldu' : 'Depoyu doldur'}
      accessibilityHint={full ? undefined : 'Deponun dörtte birini ekler'}
      accessibilityState={{ disabled: full }}
      onAccessibilityTap={onVoice}
      // Touch events, as on the tank bar: a press would let go when the finger moves away.
      onTouchStart={({ nativeEvent }) => start(nativeEvent.identifier)}
      onTouchEnd={released}
      onTouchCancel={released}
      style={[
        s.pump,
        { backgroundColor: down ? c.line : c.panel, transform: [{ scale: down ? 0.97 : 1 }] },
      ]}
    >
      <Icon name={full ? 'ok' : 'pump'} color={c.accent} size={24} />
      <Text style={[s.text, { color: c.text }]}>
        {full ? 'Depo doldu' : 'Doldurmak için basılı tut'}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  pump: {
    minHeight: 60,
    borderRadius: 30,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    paddingVertical: 10,
    paddingHorizontal: 16,
  },
  text: { fontSize: 15, lineHeight: 21, fontWeight: '600', flexShrink: 1 },
});
