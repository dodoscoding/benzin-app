import type { ComponentProps } from 'react';
import { StyleSheet, Text, View, type TextProps } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { markColor, placeIcon } from '../places/placeIcon';
import type { PlaceKind } from '../places/visits';
import { useColors } from './colors';
import { Icon } from './MainScreen';
import type { StopMark } from './marks';
import { speeds } from './speed';
import { timeText } from './trips';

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

export const PIN_HEIGHT = 46;

/** Where a trip began on a map, with what the place is to the driver. */
export function StartMark({ kind, muted = false }: { kind?: PlaceKind; muted?: boolean }) {
  const color = muted ? '#4e5c6d' : '#121a24';
  return (
    <View style={[s.mark, s.start, { borderColor: color }]}>
      {kind ? (
        <Icon name={placeIcon(kind)} color={color} size={16} />
      ) : (
        <View style={[s.dot, { backgroundColor: color }]} />
      )}
    </View>
  );
}

/** The pin on a map where a trip ended, with what the place is to the driver. Its tip is at the bottom. */
export function Pin({
  kind,
  icon,
  muted = false,
  symbol = kind && placeIcon(kind, icon),
  color = '#e0322a',
  on = '#ffffff',
}: {
  kind?: PlaceKind;
  icon?: string | null;
  muted?: boolean;
  /** Another picture than that of the kind. */
  symbol?: ComponentProps<typeof Icon>['name'];
  color?: string;
  /** What lies on that colour. */
  on?: string;
}) {
  const c = useColors();
  return (
    <View>
      <Svg width={36} height={PIN_HEIGHT} viewBox="0 0 36 46">
        <Path
          d="M18 45C15.5 35 3 29.5 3 16.5a15 15 0 0 1 30 0C33 29.5 20.5 35 18 45Z"
          fill={muted ? c.muted : color}
          stroke="#ffffff"
          strokeWidth={2}
        />
        {!symbol && <Circle cx={18} cy={16.5} r={5.5} fill="#ffffff" />}
      </Svg>
      {symbol && (
        <View style={s.head}>
          <Icon name={symbol} color={on} size={18} />
        </View>
      )}
    </View>
  );
}

/** How much of the way was driven at which speed. */
export function SpeedBar({ shares, height = 5 }: { shares: readonly number[]; height?: number }) {
  return (
    <View style={{ flexDirection: 'row', gap: 3 }}>
      {shares.map(
        (share, i) =>
          share > 0 && (
            <View
              key={i}
              style={{
                flex: share,
                minWidth: height,
                height,
                borderRadius: height / 2,
                backgroundColor: speeds[i].color,
              }}
            />
          ),
      )}
    </View>
  );
}

/** One of the driver's own places on a map, or a petrol station. White is readable on both colours. */
export function PlaceMark({ kind }: { kind: PlaceKind }) {
  const station = kind === 'station';
  return (
    <View style={[s.mark, station ? s.station : s.own, { backgroundColor: markColor(kind) }]}>
      <Icon name={placeIcon(kind)} color="#ffffff" size={station ? 12 : 16} />
    </View>
  );
}

/** A stop on the way: a parking sign or the picture of a known place, and how long it was. */
export function StopSign({ kind, icon, from, until, small = false }: StopMark & { small?: boolean }) {
  return (
    <View style={[s.stop, small && s.smallStop]}>
      <Icon name={kind ? placeIcon(kind, icon) : 'parking'} color="#ffffff" size={small ? 14 : 16} />
      {!small && (
        <Text allowFontScaling={false} style={s.stopTime}>
          {timeText(until - from)}
        </Text>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  stop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    borderColor: '#ffffff',
    backgroundColor: '#1b56c4',
    paddingLeft: 6,
    paddingRight: 9,
  },
  smallStop: { width: 24, height: 24, paddingLeft: 0, paddingRight: 0, justifyContent: 'center' },
  stopTime: { color: '#ffffff', fontSize: 13, lineHeight: 17, fontWeight: '600' },
  mark: { borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  start: { width: 28, height: 28, borderWidth: 3, backgroundColor: '#ffffff' },
  dot: { width: 10, height: 10, borderRadius: 5 },
  own: {
    width: 28,
    height: 28,
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  station: {
    width: 22,
    height: 22,
    borderWidth: 1.5,
    borderColor: '#ffffff',
  },
  head: { position: 'absolute', top: 7.5, left: 9 },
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
