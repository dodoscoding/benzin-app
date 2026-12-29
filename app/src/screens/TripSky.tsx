import { useMemo } from 'react';
import Svg, {
  G,
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import type { Position } from '../tracking/trip';
import { discAt, lightAt, skies, starsFor } from './daylight';
import { routeLine } from './route';

/** Two rows of hills along the bottom, for a picture of 100 by 100. */
const HILLS = [
  'M0 74 L9 69 L17 72 L27 62 L33 66 L41 57 L48 64 L57 60 L66 68 L76 61 L86 67 L100 59 V100 H0Z',
  'M0 84 L12 79 L25 83 L38 76 L52 82 L64 77 L79 83 L90 78 L100 81 V100 H0Z',
];

/**
 * The road of a trip under the sky it began in. It is drawn from the recorded points alone, so it
 * needs no map, and no map's name on it.
 */
export function TripSky({
  points,
  startedAt,
  muted,
  width,
  height,
  top,
  bottom,
}: {
  points: readonly Position[];
  startedAt: number;
  /** From another car. */
  muted: boolean;
  width: number;
  height: number;
  /** What the texts take up above and below the road. */
  top: number;
  bottom: number;
}) {
  const light = lightAt(startedAt, points[0]);
  const [high, middle, low] = skies[muted ? 'muted' : light];
  const room = height - top - bottom;
  const line = useMemo(() => routeLine(points, width, room, 20), [points, width, room]);
  const stars = useMemo(() => (light === 'night' ? starsFor(startedAt) : []), [light, startedAt]);
  const disc = discAt(light);
  const [x, y] = [disc.x * width, top + disc.y * room];
  const night = light === 'night';
  // Their own names, as a browser would share them between all pictures.
  const [sky, glow] = [`sky-${muted ? 'muted' : light}`, `glow-${night}`];
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={sky} x1="0" y1="0" x2="0.35" y2="1">
          <Stop offset="0" stopColor={high} />
          <Stop offset="0.6" stopColor={middle} />
          <Stop offset="1" stopColor={low} />
        </LinearGradient>
        <RadialGradient id={glow} cx="0.5" cy="0.5" r="0.5">
          <Stop offset="0" stopColor={night ? '#c9d6ff' : '#ffe1a8'} stopOpacity={0.42} />
          <Stop offset="1" stopColor={night ? '#c9d6ff' : '#ffe1a8'} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={width} height={height} fill={`url(#${sky})`} />
      {!muted && (
        <>
          {stars.map((star, i) => (
            <Circle
              key={i}
              cx={star.x * width}
              cy={star.y * height * 0.62}
              r={star.size}
              fill="#ffffff"
              opacity={0.55}
            />
          ))}
          {room > 0 && (
            <>
              <Circle cx={x} cy={y} r={night ? 46 : 84} fill={`url(#${glow})`} />
              <Circle
                cx={x}
                cy={y}
                r={night ? 11 : 19}
                fill={night ? '#e8edff' : '#ffedc4'}
                opacity={night ? 0.75 : 0.5}
              />
            </>
          )}
        </>
      )}
      {HILLS.map((d) => (
        <Path
          key={d}
          d={d}
          fill="#000000"
          opacity={0.17}
          transform={[{ scaleX: width / 100 }, { scaleY: height / 100 }]}
        />
      ))}
      {line && (
        <G transform={[{ translateY: top }]}>
          {[
            [17, 0.12],
            [10, 0.2],
            [5, 1],
          ].map(([w, opacity]) => (
            <Path
              key={w}
              d={line.d}
              fill="none"
              stroke="#ffffff"
              strokeWidth={w}
              strokeOpacity={opacity}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ))}
          <Circle
            cx={line.start.x}
            cy={line.start.y}
            r={7}
            fill={middle}
            stroke="#ffffff"
            strokeWidth={3.5}
          />
          <Circle cx={line.end.x} cy={line.end.y} r={9} fill="#ffffff" />
          <Circle cx={line.end.x} cy={line.end.y} r={5} fill={muted ? middle : '#ea4335'} />
        </G>
      )}
    </Svg>
  );
}
