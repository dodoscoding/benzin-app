import { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, View, type GestureResponderEvent } from 'react-native';
import { useColors } from './colors';

/** A button that acts for as long as it is held, and fills with how far that has come. */
export function HoldButton({
  label,
  progress,
  onHold,
  onVoice,
  accessibilityLabel,
  accessibilityHint,
  disabled = false,
  maxFontSizeMultiplier,
}: {
  label: string;
  /** From 0 to 1. */
  progress: number;
  /** `gone` when it lets go because the button is taken away. */
  onHold: (down: boolean, gone?: boolean) => void;
  /** One VoiceOver activation, which can't hold. */
  onVoice: () => void;
  accessibilityLabel: string;
  accessibilityHint: string;
  disabled?: boolean;
  maxFontSizeMultiplier?: number;
}) {
  const c = useColors();
  const [down, setDown] = useState(false);
  /** The finger that holds it. */
  const finger = useRef<number | string | null>(null);

  const stop = (gone?: boolean) => {
    if (finger.current === null) return;
    finger.current = null;
    setDown(false);
    onHold(false, gone);
  };
  // Only the finger that pressed it lets it go.
  const released = ({ nativeEvent }: GestureResponderEvent) => {
    if (nativeEvent.changedTouches.some((t) => t.identifier === finger.current)) stop();
  };

  // Lets go when the app goes to the background, and when the button goes away.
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
      stopNow.current(true);
    };
  }, []);

  return (
    <View
      accessible
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      onAccessibilityTap={disabled ? undefined : onVoice}
      // Touch events, as on the tank bar: a press would let go when the finger moves away.
      onTouchStart={({ nativeEvent }) => {
        if (disabled || finger.current !== null) return;
        finger.current = nativeEvent.identifier;
        setDown(true);
        onHold(true);
      }}
      onTouchEnd={released}
      onTouchCancel={released}
      style={[
        s.button,
        {
          backgroundColor: down ? c.line : c.panel,
          transform: [{ scale: down ? 0.97 : 1 }],
          opacity: disabled ? 0.5 : 1,
        },
      ]}
    >
      <View pointerEvents="none" style={[s.fill, { width: `${progress * 100}%` }]} />
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[s.text, { color: c.text }]}>
        {label}
      </Text>
    </View>
  );
}

const s = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: 26,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  fill: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    backgroundColor: '#ffffff26',
  },
  text: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
    textAlign: 'center',
  },
});
