import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { liquidRested, startPressed } from '../haptics';
import { dark } from './colors';
import { ScreenLiquid } from './ScreenLiquid';
import { Star } from './Star';
import { useReducedMotion } from './useReducedMotion';
import { restLevel, RISE_SECONDS, SENTENCE_MAX_SCALE, starWidth, welcomeLevel } from './welcome';
import { t } from '../i18n';

/** What a driver without a car sees first. Black in light and dark. */
export function WelcomeScreen({
  onStart,
  onReceive,
  onTestPage,
}: {
  onStart: () => void;
  /** For a driver whose car is already on someone else's phone. */
  onReceive: () => void;
  onTestPage: () => void;
}) {
  const { width, height, fontScale } = useWindowDimensions();
  const reduced = useReducedMotion();
  // A second tap, while the liquid rises, does nothing.
  const started = useRef(false);
  // Where the space around the button starts, measured, as it grows with the text size.
  const [buttonSpace, setButtonSpace] = useState(0);
  const rest = buttonSpace ? restLevel(height, buttonSpace) : 0;
  const level = useCallback((t: number) => welcomeLevel(t, rest), [rest]);
  const [rise] = useState(() => new Animated.Value(0));
  const [shown] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reduced === undefined) return;
    if (reduced) {
      rise.setValue(1);
      shown.setValue(1);
      return;
    }
    const animation = Animated.parallel([
      Animated.timing(rise, {
        toValue: 1,
        delay: 250,
        duration: 1000,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(shown, { toValue: 1, delay: 800, duration: 450, useNativeDriver: true }),
    ]);
    animation.start();
    return () => animation.stop();
  }, [reduced, rise, shown]);

  const star = starWidth(width, height, fontScale);
  // The star starts near the middle of the screen, at 300/520 of its size.
  const starMoves = {
    transform: [
      { translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [height * 0.17, 0] }) },
      { scale: rise.interpolate({ inputRange: [0, 1], outputRange: [0.58, 1] }) },
    ],
  };

  return (
    <View style={s.screen}>
      <StatusBar style="light" />
      {!!rest && (
        <ScreenLiquid
          level={level}
          seconds={RISE_SECONDS}
          color={dark.accent}
          reduced={reduced}
          onRest={liquidRested}
        />
      )}
      <SafeAreaView style={s.fill}>
        {/* Ends above the liquid, so the white text is only ever on black. */}
        <ScrollView alwaysBounceVertical={false} contentContainerStyle={s.content}>
          <View style={s.sky}>
            {reduced !== undefined && (
              <Animated.View style={starMoves}>
                <Pressable
                  accessibilityRole="image"
                  accessibilityLabel="FueLLog"
                  accessibilityHint={t('Sürüş testini açmak için basılı tut')}
                  onLongPress={onTestPage}
                >
                  <Star width={star} />
                </Pressable>
              </Animated.View>
            )}
          </View>
          <Animated.View style={{ opacity: shown }}>
            {/* Larger than this, its longest word no longer fits on a line. */}
            <Text
              accessibilityRole="header"
              maxFontSizeMultiplier={SENTENCE_MAX_SCALE}
              style={s.say}
            >
              {t('Arabaya binmeden ne kadar yolun kaldığını gör.')}
            </Text>
          </Animated.View>
        </ScrollView>
        <Animated.View
          style={[s.buttonSpace, { opacity: shown }]}
          onLayout={(e) => setButtonSpace(e.nativeEvent.layout.y)}
        >
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              if (started.current) return;
              started.current = true;
              startPressed();
              onStart();
            }}
            style={({ pressed }) => [s.button, pressed && s.pressed]}
          >
            <Text style={s.buttonText}>{t('Başla')}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              if (!started.current) onReceive();
            }}
            style={({ pressed }) => [s.second, pressed && s.pressed]}
          >
            <Text style={s.secondText}>{t('Paylaşılan arabayı ekle')}</Text>
          </Pressable>
        </Animated.View>
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  fill: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: 26 },
  sky: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 16 },
  say: { color: '#fff', fontSize: 33, fontWeight: '700', letterSpacing: -0.8 },
  buttonSpace: { paddingTop: 56, paddingHorizontal: 26, paddingBottom: 20 },
  button: {
    minHeight: 58,
    borderRadius: 29,
    paddingVertical: 14,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  second: { minHeight: 44, marginTop: 8, alignItems: 'center', justifyContent: 'center' },
  secondText: { color: '#fff', fontSize: 16, fontWeight: '600', textAlign: 'center' },
  pressed: { opacity: 0.7 },
  buttonText: { color: '#000', fontSize: 17, fontWeight: '600' },
});
