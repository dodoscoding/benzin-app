import { type ReactNode, useId } from 'react';
import { StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  G,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text,
} from 'react-native-svg';
import { amountLeft, HEIGHT, RADIUS } from './tank';

// The one look of the tank: in the fuel form, on the tank bar and where the opening lands.

/** Dark glass in both themes, so that white reads on the fuel and beside it. */
export const GLASS = '#0f1621';
/** The fuel, brighter towards its surface. */
const FUEL = ['#0a5cf0', '#2f8ff5', '#5cc8fa'];
const LOW_FUEL = ['#a85a00', '#d97a06', '#f5ab3d'];

/** The box the tank is drawn in. */
export const tankStyle: ViewStyle = {
  height: HEIGHT,
  overflow: 'hidden',
  backgroundColor: GLASS,
  borderRadius: RADIUS,
};

/** The colour of the wave behind the fuel. */
export const backColor = (low: boolean) => (low ? LOW_FUEL : FUEL)[1];

/** The gradient `id + 'f'` along the fuel, up to `edge`, and the shine `id + 's'` across it. */
export function FuelDefs({ id, edge, low }: { id: string; edge: number; low: boolean }) {
  const fuel = low ? LOW_FUEL : FUEL;
  return (
    <>
      <LinearGradient
        id={id + 'f'}
        gradientUnits="userSpaceOnUse"
        x1={0}
        y1={0}
        x2={Math.max(1, edge)}
        y2={0}
      >
        <Stop offset={0} stopColor={fuel[0]} />
        <Stop offset={0.65} stopColor={fuel[1]} />
        <Stop offset={1} stopColor={fuel[2]} />
      </LinearGradient>
      <LinearGradient id={id + 's'} x1={0} y1={0} x2={0} y2={1}>
        <Stop offset={0} stopColor="#fff" stopOpacity={0.3} />
        <Stop offset={0.45} stopColor="#fff" stopOpacity={0.03} />
        <Stop offset={1} stopColor="#001a44" stopOpacity={0.3} />
      </LinearGradient>
    </>
  );
}

/** The quarter marks, as on a car's gauge, and the percentage of the tank bar. */
export function TankMarks({
  width,
  height = HEIGHT,
  quarters,
  level = 0,
  percent,
}: {
  width: number;
  height?: number;
  quarters?: boolean;
  /** Places the percentage: the level the tank is at, not where its surface swings. */
  level?: number;
  percent?: string | null;
}) {
  return (
    <G fill="#fff">
      {quarters &&
        [0.25, 0.5, 0.75].map((q) => {
          const long = q === 0.5 ? 16 : 10;
          return (
            <Rect
              key={q}
              x={width * q - 1}
              y={height - long}
              width={2}
              height={long}
              opacity={0.45}
            />
          );
        })}
      {!!percent && (
        <Text
          x={amountLeft(width * level, width, 24 * percent.length + 12, false)}
          // The baseline that puts the digits in the middle.
          y={height / 2 + 16}
          fontSize={44}
          fontWeight="600"
          letterSpacing={-1}
        >
          {percent}
        </Text>
      )}
    </G>
  );
}

/** The light edge of the glass. */
export function TankRim({
  width,
  height = HEIGHT,
  radius = RADIUS,
}: {
  width: number;
  height?: number;
  radius?: number;
}) {
  return (
    <Rect
      x={0.75}
      y={0.75}
      width={width - 1.5}
      height={height - 1.5}
      rx={Math.max(0, radius - 0.75)}
      fill="none"
      stroke="#fff"
      strokeWidth={1.5}
      strokeOpacity={0.14}
    />
  );
}

/** The fuel lights what is under the tank. It goes before the tank, in the same parent. */
export function TankGlow({ edge, low = false }: { edge: number; low?: boolean }) {
  if (edge < 36) return null;
  return <View style={[s.glow, low && s.lowGlow, { width: edge - 40 }]} />;
}

/** The tank with its fuel. The children are drawn over the fuel, under the rim. */
export function TankLook({
  width,
  front,
  back,
  edge,
  bubbles,
  low = false,
  children,
}: {
  width: number;
  /** The paths of the surface, from `wave`. */
  front: string;
  back: string;
  /** Where the surface is, from the left. */
  edge: number;
  bubbles: { x: number; y: number; r: number }[];
  low?: boolean;
  children?: ReactNode;
}) {
  const id = useId();
  return (
    <Svg width={width} height={HEIGHT} pointerEvents="none">
      <Defs>
        <ClipPath id={id + 'c'}>
          <Path d={front || 'M0 0Z'} />
        </ClipPath>
        <FuelDefs id={id} edge={edge} low={low} />
      </Defs>
      <Path d={back || 'M0 0Z'} fill={backColor(low)} opacity={0.35} />
      <G clipPath={`url(#${id}c)`}>
        <Rect width={width} height={HEIGHT} fill={`url(#${id}f)`} />
        {bubbles.map((b, i) => (
          <Circle key={i} cx={b.x} cy={b.y} r={b.r} opacity={0.25} fill="#fff" />
        ))}
        <Rect width={width} height={HEIGHT} fill={`url(#${id}s)`} />
      </G>
      {children}
      <TankRim width={width} />
    </Svg>
  );
}

const s = StyleSheet.create({
  glow: {
    position: 'absolute',
    left: 20,
    bottom: 6,
    height: 40,
    borderRadius: 20,
    boxShadow: '0 12px 28px #2f8ff599',
  },
  lowGlow: { boxShadow: '0 12px 28px #d97a0699' },
});
