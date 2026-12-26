import { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import type { Fuel } from 'fuel-engine';
import { number } from './trips';
import { useColors } from './colors';
import { useReducedMotion } from './useReducedMotion';
import { tankPercent } from './fuelPage';
import { arc, arcLength, dialLevels, dialPlaces, emptyLevels, glide, type Levels } from './dial';
import { percentText } from '../i18n';

/** The drawn part of the dial, apart from the texts so that only it redraws while it moves. */
function Arcs({ target, color }: { target: Levels | null; color: string }) {
  const c = useColors();
  const reduced = useReducedMotion();
  // An unknown level counts as empty, so the dial fills from empty once it is known.
  const { lowest, level, highest } = target ?? emptyLevels;
  const unknown = !target;
  const [shown, setShown] = useState(emptyLevels);
  // What is on screen, so that a new target is approached from there.
  const onScreen = useRef(emptyLevels);
  useEffect(() => {
    if (reduced === undefined) return;
    const from = onScreen.current;
    const to = { lowest, level, highest };
    let start = 0;
    let raf = requestAnimationFrame(function draw(ms) {
      start ||= ms;
      const next = reduced || unknown ? to : glide(from, to, ms - start);
      onScreen.current = next;
      setShown(next);
      if (next !== to) raf = requestAnimationFrame(draw);
    });
    return () => cancelAnimationFrame(raf);
  }, [lowest, level, highest, unknown, reduced]);
  // Nothing is placed before the Reduce Motion setting is read.
  const places = target && reduced !== undefined ? dialPlaces(reduced ? target : shown) : null;
  return (
    <Svg width="100%" height="100%" viewBox="0 0 300 250" fill="none">
      <Path d={arc} stroke={c.line} strokeWidth={13} />
      {places && (
        <>
          <Path
            d={arc}
            stroke={color}
            strokeWidth={13}
            opacity={0.45}
            strokeDasharray={[places.faded, arcLength]}
          />
          <Path
            d={arc}
            stroke={color}
            strokeWidth={13}
            strokeDasharray={[places.solid, arcLength]}
          />
        </>
      )}
      <Path
        d="M57 224 A116 116 0 1 1 243 224"
        stroke={c.muted}
        strokeWidth={6}
        strokeDasharray={[2.57, 10.23]}
      />
      {places && <Line {...places.mark} stroke={c.text} strokeWidth={4} />}
    </Svg>
  );
}

export function FuelDial({ fuel, tankLitres }: { fuel: Fuel | null; tankLitres: number }) {
  const c = useColors();
  const color = fuel?.lowFuel ? c.amber : c.accent;
  return (
    <View
      style={{
        alignSelf: 'center',
        width: '100%',
        maxWidth: 322,
        aspectRatio: 1.2,
        marginTop: 6,
      }}
    >
      <Arcs target={dialLevels(fuel, tankLitres)} color={color} />
      {fuel && (
        <>
          <View
            style={{
              position: 'absolute',
              top: '36%',
              width: '85%',
              alignSelf: 'center',
              alignItems: 'center',
            }}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.1}
              style={{
                fontSize: 54,
                fontWeight: '600',
                color: fuel.lowFuel ? color : c.text,
                letterSpacing: -2,
                transform: [{ scaleX: 1.16 }],
                fontVariant: ['tabular-nums'],
              }}
            >
              ~{number(fuel.rangeKm)}
              <Text style={{ fontSize: 17, letterSpacing: 0 }}> km</Text>
            </Text>
            <Text style={[{ color, fontWeight: '600', fontSize: 20 }]}>
              {percentText(tankPercent(fuel.litres, tankLitres))}
            </Text>
          </View>
          <Text
            style={{
              position: 'absolute',
              bottom: 0,
              alignSelf: 'center',
              color: c.text,
              fontWeight: '600',
            }}
          >
            {number(fuel.litres, 1)} / {tankLitres} L
          </Text>
        </>
      )}
    </View>
  );
}
