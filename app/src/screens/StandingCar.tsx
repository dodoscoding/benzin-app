import { Image, View, type ImageSourcePropType, type ViewStyle } from 'react-native';
import Svg, { Ellipse, Path } from 'react-native-svg';
import type { Road } from './scenes';
import type { Stance } from './stance';

/** The height a car on a road takes up, and how far above its lower edge the wheels stand. */
export const STANDING_HEIGHT = 236;
const WHEELS_UP = 32;

type Light = {
  /** What the scene's light leaves of the photo's colours, which were taken in a bright studio. */
  tone: string;
  /** The light that catches the car's edge, and from where. */
  edge: string;
  from: { x: number; y: number };
  shadow: string;
  depth: number;
  /** How far the shadow falls towards the camera. */
  cast: { x: number; y: number };
  /** How strongly the ground mirrors the car. */
  mirror: number;
};
const lights: Record<Road, Light> = {
  sunset: {
    tone: '#d9a48f',
    edge: '#ffc98a',
    from: { x: -1.3, y: -0.7 },
    shadow: '#140508',
    depth: 1,
    cast: { x: 16, y: 15 },
    mirror: 0,
  },
  rain: {
    tone: '#93a4b8',
    edge: '#a9c6de',
    from: { x: 0, y: -0.9 },
    shadow: '#02060b',
    depth: 0.9,
    cast: { x: 0, y: 2 },
    mirror: 0.42,
  },
  snow: {
    tone: '#cddaee',
    edge: '#f4f8ff',
    from: { x: 0, y: -0.7 },
    shadow: '#1d2f4b',
    depth: 0.85,
    cast: { x: 5, y: 5 },
    mirror: 0,
  },
  night: {
    tone: '#7686b4',
    edge: '#7f9be6',
    from: { x: 0.6, y: -0.9 },
    shadow: '#010207',
    depth: 1,
    cast: { x: 0, y: 2 },
    mirror: 0.1,
  },
};

const SOFT = 9;
/** Room around the shadow, so that its soft edge isn't cut. */
const ROOM = 60;

/** A car in the light of its road, with its wheels on the ground. */
export function StandingCar({
  source,
  label,
  stance,
  width,
  ratio,
  road,
  side = false,
  mirrored = false,
  onError,
}: {
  source: ImageSourcePropType;
  label?: string;
  stance: Stance;
  width: number;
  /** The picture's height for a width of 1. */
  ratio: number;
  road: Road;
  side?: boolean;
  /** Turns the picture around. */
  mirrored?: boolean;
  onError?: () => void;
}) {
  const light = lights[road];
  // The drawn cars fill their picture, the photos have a margin.
  const w = side ? width * 0.94 : width;
  const h = w * ratio;
  const at = ({ x, y }: { x: number; y: number }) => ({ x: x * w, y: y * h });
  const [left, near, right] = [stance.left, stance.near, stance.right].map(at);
  const size = { position: 'absolute', left: 0, top: 0, width: w, height: h } as const;

  // The fourth wheel is hidden, but the shadow lies under it too.
  const outline = side
    ? [
        { x: w * 0.05, y: h - 3 },
        { x: w * 0.95, y: h - 3 },
        { x: w * 0.92, y: h - 11 },
        { x: w * 0.08, y: h - 11 },
      ]
    : [left, near, right, { x: left.x + right.x - near.x, y: left.y + right.y - near.y }];
  const middle = {
    x: outline.reduce((sum, p) => sum + p.x, 0) / 4,
    y: outline.reduce((sum, p) => sum + p.y, 0) / 4,
  };
  const area = (dx: number, dy: number) =>
    outline
      .map(({ x, y }, i) => {
        // The body reaches a little further than the wheels.
        const px = middle.x + (x - middle.x) * 1.06 + dx + ROOM;
        const py = middle.y + (y - middle.y) * 1.04 + dy + ROOM;
        return `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`;
      })
      .join('') + 'Z';
  const soft = (d: string, spread: number, opacity: number) =>
    Array.from({ length: SOFT }, (_, i) => (
      <Path
        key={spread + ':' + i}
        d={d}
        fill={light.shadow}
        stroke={light.shadow}
        strokeWidth={((i + 0.5) / SOFT) * spread}
        strokeLinejoin="round"
        opacity={opacity}
      />
    ));

  /** One side of the car upside down, its wheels against those of the car. */
  const reflection = (from: number, to: number, other: { x: number; y: number }) => {
    const slope = other.x === near.x ? 0 : (other.y - near.y) / (other.x - near.x);
    return (
      <View
        style={{
          position: 'absolute',
          left: from,
          top: 0,
          width: to - from,
          height: h + ROOM,
          overflow: 'hidden',
        }}
      >
        <Image
          accessible={false}
          source={source}
          blurRadius={3}
          style={{
            ...size,
            left: -from,
            opacity: light.mirror,
            transformOrigin: [near.x, near.y, 0],
            transform: [{ skewY: `${Math.atan(2 * slope)}rad` }, { scaleY: -1 }],
          }}
        />
      </View>
    );
  };
  const turned: ViewStyle = { transform: [{ scaleX: mirrored ? -1 : 1 }] };
  return (
    <View style={{ width, height: STANDING_HEIGHT }}>
      <View
        style={{
          position: 'absolute',
          left: (width - w) / 2,
          top: STANDING_HEIGHT - WHEELS_UP - near.y,
          width: w,
          height: h,
          ...turned,
        }}
      >
        {light.mirror > 0 && (
          <>
            {reflection(0, near.x, left)}
            {reflection(near.x, w, right)}
          </>
        )}
        <Svg
          pointerEvents="none"
          width={w + 2 * ROOM}
          height={h + 2 * ROOM}
          style={{ position: 'absolute', left: -ROOM, top: -ROOM }}
        >
          {soft(area(light.cast.x, light.cast.y), 34, 0.055 * light.depth)}
          {soft(area(0, 0), 13, 0.16 * light.depth)}
          {[left, near, right].map(({ x, y }, i) => (
            <Ellipse
              key={i}
              cx={x + ROOM}
              cy={y + ROOM - 1.5}
              rx={w * 0.04}
              ry={3.2}
              fill={light.shadow}
              opacity={0.75 * light.depth}
            />
          ))}
        </Svg>
        <Image
          accessible={false}
          source={source}
          style={{
            ...size,
            tintColor: light.edge,
            opacity: 0.75,
            transform: [{ translateX: light.from.x }, { translateY: light.from.y }],
          }}
        />
        <View style={{ ...size, isolation: 'isolate' }}>
          <Image accessibilityLabel={label} source={source} style={size} onError={onError} />
          <Image
            accessible={false}
            source={source}
            style={{ ...size, tintColor: light.tone, mixBlendMode: 'multiply' }}
          />
        </View>
      </View>
    </View>
  );
}
