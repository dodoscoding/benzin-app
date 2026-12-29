import { useMemo } from 'react';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { Position } from '../tracking/trip';
import { lightAt, skies, starsFor } from './daylight';

/** Two rows of hills along the bottom, for a picture of 100 by 100. */
const HILLS = [
  'M0 74 L9 69 L17 72 L27 62 L33 66 L41 57 L48 64 L57 60 L66 68 L76 61 L86 67 L100 59 V100 H0Z',
  'M0 84 L12 79 L25 83 L38 76 L52 82 L64 77 L79 83 L90 78 L100 81 V100 H0Z',
];

/** The sky that a trip began in, to put white texts on. */
export function TripSky({
  startedAt,
  place,
  muted,
  width,
  height,
}: {
  startedAt: number;
  place?: Position;
  /** From another car. */
  muted: boolean;
  width: number;
  height: number;
}) {
  const light = lightAt(startedAt, place);
  const [high, middle, low] = skies[muted ? 'muted' : light];
  const night = light === 'night' && !muted;
  const stars = useMemo(() => (night ? starsFor(startedAt) : []), [night, startedAt]);
  // Its own name, as a browser would share it between all pictures.
  const sky = `sky-${muted ? 'muted' : light}`;
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={sky} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={high} />
          <Stop offset="0.6" stopColor={middle} />
          <Stop offset="1" stopColor={low} />
        </LinearGradient>
      </Defs>
      <Rect width={width} height={height} fill={`url(#${sky})`} />
      {stars.map((star, i) => (
        <Circle
          key={i}
          cx={star.x * width}
          cy={star.y * height * 0.62}
          r={star.size}
          fill="#ffffff"
          opacity={0.4}
        />
      ))}
      {HILLS.map((d) => (
        <Path
          key={d}
          d={d}
          fill="#000000"
          opacity={0.13}
          transform={[{ scaleX: width / 100 }, { scaleY: height / 100 }]}
        />
      ))}
    </Svg>
  );
}
