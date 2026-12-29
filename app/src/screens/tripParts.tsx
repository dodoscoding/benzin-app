import { StyleSheet, Text, type TextProps } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useColors } from './colors';

type TripTextProps = TextProps & {
  kind?: 'heading' | 'button' | 'body' | 'small';
  color: string;
};

/** A text of the trips page and of a trip's details. */
export function Txt({ kind = 'body', color, style, ...props }: TripTextProps) {
  return <Text {...props} style={[s[kind], { color }, style]} />;
}

export const pressed = ({ pressed }: { pressed: boolean }) => pressed && { opacity: 0.6 };

/** Where a trip began, as a ring, or where it ended. The same on the map and beside it. */
export function EndMark({ arrival = false, color }: { arrival?: boolean; color: string }) {
  const c = useColors();
  return (
    <Svg width={22} height={22}>
      <Circle cx={11} cy={11} r={10} fill={c.panel} />
      <Circle
        cx={11}
        cy={11}
        r={arrival ? 7.5 : 6}
        fill={arrival ? color : c.panel}
        stroke={color}
        strokeWidth={arrival ? 0 : 3.5}
      />
    </Svg>
  );
}

const s = StyleSheet.create({
  body: { fontSize: 16, lineHeight: 23 },
  small: { fontSize: 14, lineHeight: 20 },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '700', flexShrink: 1 },
  button: { fontSize: 16, lineHeight: 22, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
