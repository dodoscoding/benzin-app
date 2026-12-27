import { useId } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

/** A colour that deepens or fades downwards over what is behind it, as far as `to` of the height. */
export function Wash({
  colour,
  from,
  till,
  to = 1,
}: {
  colour: string;
  /** The opacity at the top, and at `to`. */
  from: number;
  till: number;
  to?: number;
}) {
  const id = useId();
  // Yoga takes an absolute child's percent size inside the parent's padding; this View doesn't.
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colour} stopOpacity={from} />
            <Stop offset="1" stopColor={colour} stopOpacity={till} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height={`${to * 100}%`} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}
