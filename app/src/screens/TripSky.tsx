import { useMemo } from 'react';
import Svg, { Circle, Defs, G, LinearGradient, Mask, Rect, Stop } from 'react-native-svg';
import type { Position } from '../tracking/trip';
import { lightAt, skies, starsFor } from './daylight';

/** The sky that a trip began in, to put white texts on. */
export function TripSky({
  startedAt,
  place,
  muted,
  width,
  height,
  fade = 0,
}: {
  startedAt: number;
  place?: Position;
  /** From another car. */
  muted: boolean;
  width: number;
  height: number;
  /** How far down from its top it comes out of what is behind it. */
  fade?: number;
}) {
  const light = lightAt(startedAt, place);
  const [high, middle, low] = skies[muted ? 'muted' : light];
  const night = light === 'night' && !muted;
  const stars = useMemo(() => (night ? starsFor(startedAt) : []), [night, startedAt]);
  // Its own names, as a browser would share them between all pictures.
  const sky = `sky-${muted ? 'muted' : light}`;
  const [out, mask] = [`out-${fade}-${height}`, `mask-${fade}-${height}`];
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={sky} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={high} />
          <Stop offset="0.6" stopColor={middle} />
          <Stop offset="1" stopColor={low} />
        </LinearGradient>
        <LinearGradient id={out} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#ffffff" stopOpacity={0} />
          <Stop offset={(0.5 * fade) / height} stopColor="#ffffff" stopOpacity={0.55} />
          <Stop offset={fade / height} stopColor="#ffffff" stopOpacity={1} />
        </LinearGradient>
        <Mask id={mask} x="0" y="0" width={width} height={height} maskUnits="userSpaceOnUse">
          <Rect width={width} height={height} fill={fade ? `url(#${out})` : '#ffffff'} />
        </Mask>
      </Defs>
      <G mask={fade ? `url(#${mask})` : undefined}>
        <Rect width={width} height={height} fill={`url(#${sky})`} />
        {stars.map((star, i) => (
          <Circle
            key={i}
            cx={star.x * width}
            cy={fade + star.y * (height - fade)}
            r={star.size}
            fill="#ffffff"
            opacity={0.35}
          />
        ))}
      </G>
    </Svg>
  );
}
