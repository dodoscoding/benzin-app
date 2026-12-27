import { useEffect, useEffectEvent, useState } from 'react';
import {
  Animated,
  Easing,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { popup as colors } from '../screens/colors';
import { useReducedMotion } from '../screens/useReducedMotion';
import { closePopup, markDrawn, pressButton, swipeAway, wasDrawn, type Shown } from './popup';

const ICONS = {
  success: 'M5.5 12.5l4.3 4.3 8.7-9.3',
  info: 'M12 11v6M12 7v.01',
  warning: 'M12 6v7M12 17.5v.01',
  error: 'M7.5 7.5l9 9M16.5 7.5l-9 9',
};
/** How far above its place the card starts, to be out of sight. A tall one starts higher. */
const ABOVE = 240;
/** What lies over the card's place: the notch and its margin. */
const OVER = 80;

/** Draws one popup, which springs in from the top and slides back out. A swipe up closes it. */
export function PopupCard({
  popup,
  leaving,
  onGone,
}: {
  popup: Shown;
  /** It has closed, and only has to get out of sight. */
  leaving: boolean;
  onGone: () => void;
}) {
  const reduced = useReducedMotion();
  const { fontScale } = useWindowDimensions();
  // Another host has brought it in already, as when a modal closes over it.
  const [there] = useState(wasDrawn);
  const [drop] = useState(() => new Animated.Value(there ? 1 : 0));
  const [drag] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (there || reduced === undefined) return;
    markDrawn();
    if (reduced) return drop.setValue(1);
    const spring = Animated.timing(drop, {
      toValue: 1,
      duration: 550,
      // Past its place and back, as on the approved mock-up.
      easing: Easing.bezier(0.2, 1.35, 0.4, 1),
      useNativeDriver: true,
    });
    spring.start();
    return () => spring.stop();
  }, [drop, reduced, there]);
  const gone = useEffectEvent(onGone);
  useEffect(() => {
    if (!leaving) return;
    if (reduced) return gone();
    const out = Animated.timing(drop, {
      toValue: 0,
      duration: 280,
      easing: Easing.in(Easing.quad),
      useNativeDriver: true,
    });
    out.start(({ finished }) => finished && gone());
    return () => out.stop();
  }, [drop, reduced, leaving]);
  const [swipe] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, { dx, dy }) => dy < -6 && -dy > Math.abs(dx),
      onPanResponderMove: (_, { dy }) => drag.setValue(Math.min(0, dy)),
      onPanResponderRelease: (_, { dy, vy }) => {
        if (dy < -24 || vy < -0.5) return swipeAway();
        Animated.spring(drag, { toValue: 0, useNativeDriver: true }).start();
      },
      onPanResponderTerminate: () => drag.setValue(0),
    }),
  );
  // With large text the card grows past the usual distance.
  const [above, setAbove] = useState(ABOVE);
  const fallen = drop.interpolate({ inputRange: [0, 1], outputRange: [-above, 0] });
  return (
    <Animated.View
      {...swipe.panHandlers}
      onLayout={({ nativeEvent }) =>
        setAbove(Math.max(ABOVE, nativeEvent.layout.height + OVER))
      }
      pointerEvents={leaving ? 'none' : 'auto'}
      accessibilityElementsHidden={leaving}
      onAccessibilityEscape={closePopup}
      style={[
        s.card,
        {
          backgroundColor: colors[popup.kind],
          opacity: drop.interpolate({
            inputRange: [0, 0.2],
            outputRange: [0, 1],
            extrapolate: 'clamp',
          }),
          transform: [{ translateY: Animated.add(fallen, drag) }],
        },
      ]}
    >
      <View accessible={false} importantForAccessibility="no-hide-descendants">
        <Svg width={24} height={24} viewBox="0 0 24 24">
          <Path
            d={ICONS[popup.kind]}
            fill="none"
            stroke={colors.on}
            strokeWidth={2.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </View>
      <View style={s.body}>
        {/* The button goes under the text once large text leaves too little beside it. */}
        <View style={[s.text, { flexBasis: 150 * fontScale }]}>
          <Text style={[s.title, { color: colors.on }]}>{popup.title}</Text>
          {!!popup.detail && <Text style={[s.detail, { color: colors.on }]}>{popup.detail}</Text>}
        </View>
        {popup.button && (
          <Pressable
            accessibilityRole="button"
            onPress={pressButton}
            style={({ pressed }) => [
              s.button,
              { backgroundColor: colors.button, opacity: pressed ? 0.65 : 1 },
            ]}
          >
            <Text style={[s.label, { color: colors.onButton }]}>{popup.button.label}</Text>
          </Pressable>
        )}
      </View>
    </Animated.View>
  );
}

const s = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: 12,
    marginTop: 6,
    borderRadius: 22,
    paddingVertical: 14,
    paddingLeft: 16,
    paddingRight: 14,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 15,
    shadowOffset: { width: 0, height: 10 },
  },
  body: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  // Takes nearly all of a shared row, and leaves the button the whole of its own.
  text: { flexGrow: 99, flexShrink: 1 },
  title: { fontSize: 16, lineHeight: 21, fontWeight: '600' },
  detail: { fontSize: 14, lineHeight: 19 },
  button: {
    flexGrow: 1,
    minHeight: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  label: { fontSize: 15, lineHeight: 21, fontWeight: '600' },
});
