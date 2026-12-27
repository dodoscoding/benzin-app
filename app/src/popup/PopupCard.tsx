import { useEffect, useState } from 'react';
import { Animated, Easing, PanResponder, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { popup as colors } from '../screens/colors';
import { useReducedMotion } from '../screens/useReducedMotion';
import { swipeAway, type Shown } from './popup';

const ICONS = { success: 'M5.5 12.5l4.3 4.3 8.7-9.3' };
/** How far above its place the card starts, to be out of sight. */
const ABOVE = 240;

/** Draws one popup, which springs in from the top. A swipe up closes it. */
export function PopupCard({ popup }: { popup: Shown }) {
  const reduced = useReducedMotion();
  const [drop] = useState(() => new Animated.Value(0));
  const [drag] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced === undefined) return;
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
  }, [drop, reduced]);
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
  const fallen = drop.interpolate({ inputRange: [0, 1], outputRange: [-ABOVE, 0] });
  return (
    <Animated.View
      {...swipe.panHandlers}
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
      <Text style={[s.title, { color: colors.on }]}>{popup.title}</Text>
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
  title: { flex: 1, fontSize: 16, lineHeight: 21, fontWeight: '600' },
});
