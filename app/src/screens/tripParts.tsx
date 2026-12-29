import { useId, useMemo } from 'react';
import { StyleSheet, Text, type TextProps } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import type { Position } from '../tracking/trip';
import { useColors } from './colors';
import { routeLine } from './route';

type TripTextProps = TextProps & {
  kind?: 'heading' | 'button' | 'body' | 'small';
  color: string;
};

/** A text of the trips page and of a trip's details. */
export function Txt({ kind = 'body', color, style, ...props }: TripTextProps) {
  return <Text {...props} style={[s[kind], { color }, style]} />;
}

export const pressed = ({ pressed }: { pressed: boolean }) => pressed && { opacity: 0.6 };

/** Room around a drawn route, for the marks at its ends. */
export const ROUTE_PAD = { small: 12, large: 34 };

/** The road that was driven, without a map: positions stay on the phone. It gets stronger on the way. */
export function RouteDrawing({
  points,
  width,
  height,
  color,
  ground,
  large = false,
}: {
  points: readonly Position[];
  width: number;
  height: number;
  color: string;
  /** The colour it is drawn on. */
  ground: string;
  large?: boolean;
}) {
  const id = 'route' + useId().replace(/\W/g, '');
  const line = useMemo(
    () => routeLine(points, width, height, large ? ROUTE_PAD.large : ROUTE_PAD.small),
    [points, width, height, large],
  );
  if (!line) return null;
  const { d, start, end } = line;
  const road = {
    d,
    fill: 'none',
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  } as const;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient
          id={id}
          gradientUnits="userSpaceOnUse"
          x1={start.x}
          y1={start.y}
          x2={end.x}
          y2={end.y}
        >
          <Stop offset="0" stopColor={color} stopOpacity={0.45} />
          <Stop offset="1" stopColor={color} stopOpacity={1} />
        </LinearGradient>
      </Defs>
      {large && (
        <>
          <Path {...road} stroke={color} strokeOpacity={0.07} strokeWidth={26} />
          <Path {...road} stroke={color} strokeOpacity={0.13} strokeWidth={14} />
        </>
      )}
      <Path {...road} stroke={`url(#${id})`} strokeWidth={large ? 5 : 2.8} />
      <Circle
        cx={start.x}
        cy={start.y}
        r={large ? 6.5 : 3}
        fill={ground}
        stroke={color}
        strokeWidth={large ? 3.5 : 2}
      />
      {large && <Circle cx={end.x} cy={end.y} r={17} fill={color} fillOpacity={0.2} />}
      <Circle
        cx={end.x}
        cy={end.y}
        r={large ? 9 : 4.5}
        fill={color}
        stroke={ground}
        strokeWidth={large ? 3 : 1.8}
      />
    </Svg>
  );
}

/** Start and arrival beside each other in one column, joined by the road between them. */
export function EndMark({ arrival = false, color }: { arrival?: boolean; color: string }) {
  const c = useColors();
  return (
    <Svg width={18} height={18}>
      {arrival && <Circle cx={9} cy={9} r={9} fill={color} fillOpacity={0.2} />}
      <Circle
        cx={9}
        cy={9}
        r={5}
        fill={arrival ? color : c.panel}
        stroke={color}
        strokeWidth={arrival ? 0 : 3}
      />
    </Svg>
  );
}

const s = StyleSheet.create({
  body: { fontSize: 16, lineHeight: 23 },
  small: { fontSize: 14, lineHeight: 20 },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '700', flexShrink: 1 },
  button: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
