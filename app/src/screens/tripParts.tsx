import { StyleSheet, Text, View, type TextProps } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useColors } from './colors';
import { Icon } from './MainScreen';

type TripTextProps = TextProps & {
  kind?: 'heading' | 'button' | 'body' | 'small';
  color: string;
};

/** A text of the trips page and of a trip's details. */
export function Txt({ kind = 'body', color, style, ...props }: TripTextProps) {
  return <Text {...props} style={[s[kind], { color }, style]} />;
}

export const pressed = ({ pressed }: { pressed: boolean }) => pressed && { opacity: 0.6 };

/** Where a trip began, as a ring, or where it ended. */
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

/** On a small map, to say that it opens. */
export function Expand() {
  const c = useColors();
  return (
    <View pointerEvents="none" style={[s.expand, { backgroundColor: c.panel }]}>
      <Icon name="expand" color={c.text} size={17} />
    </View>
  );
}

export const PIN_HEIGHT = 38;

/** The pin on the map where a trip ended. Its tip is at the bottom. */
export function Pin({ muted = false }: { muted?: boolean }) {
  const c = useColors();
  return (
    <Svg width={30} height={PIN_HEIGHT} viewBox="0 0 30 38">
      <Path
        d="M15 37C13 29 3.5 24 3.5 13.5a11.5 11.5 0 0 1 23 0C26.5 24 17 29 15 37Z"
        fill={muted ? c.muted : '#ea4335'}
        stroke="#ffffff"
        strokeWidth={1.5}
      />
      <Circle cx={15} cy={13.5} r={4.2} fill="#ffffff" />
    </Svg>
  );
}

const s = StyleSheet.create({
  expand: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { fontSize: 16, lineHeight: 23 },
  small: { fontSize: 14, lineHeight: 20 },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '700', flexShrink: 1 },
  button: { fontSize: 16, lineHeight: 22, fontWeight: '600', fontVariant: ['tabular-nums'] },
});
