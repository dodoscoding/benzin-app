import { useId } from 'react';
import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

/** A colour that deepens downwards behind what is laid over it, as far as `to` of the height. */
export function Wash({ top, bottom, to = 1 }: { top: string; bottom: string; to?: number }) {
  const id = useId();
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={top} />
          <Stop offset="1" stopColor={bottom} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height={`${to * 100}%`} fill={`url(#${id})`} />
    </Svg>
  );
}
