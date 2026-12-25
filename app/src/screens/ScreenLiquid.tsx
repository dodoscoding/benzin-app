import { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import Svg, { G, Path } from 'react-native-svg';
import { createLiquid, follow, kick, settled, still, wave } from './tank';

/**
 * The tank bar's liquid as big as its parent, filling from the bottom: the bar turned by a quarter.
 * Only this re-renders while it moves, and the frames stop once it rests or the app isn't active.
 */
export function ScreenLiquid({
  level,
  seconds,
  color,
  reduced,
  onRest,
  onFrame,
}: {
  /**
   * The share of the height covered, t seconds after the start; above 1 covers it all. A new function
   * doesn't start the time again, so give a new movement a new `key`.
   */
  level: (t: number) => number;
  /** From when on the level no longer changes. */
  seconds: number;
  color: string;
  /** Reduce Motion: the liquid is only drawn at rest. Nothing moves while it is undefined. */
  reduced: boolean | undefined;
  /** Called once, when the level has stopped changing. */
  onRest?: () => void;
  /** Called after every frame of a movement, with the seconds since the start. */
  onFrame?: (t: number) => void;
}) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [liquid] = useState(() => {
    const created = createLiquid();
    kick(created, 4);
    return created;
  });
  const [frame, setFrame] = useState({ front: '', back: '' });
  const time = useRef(0);
  const rested = useRef(false);
  const rest = useRef(onRest);
  const framed = useRef(onFrame);
  useEffect(() => {
    rest.current = onRest;
    framed.current = onFrame;
  });

  useEffect(() => {
    const { width, height } = size;
    if (!height || reduced === undefined) return;
    const draw = () =>
      setFrame({
        front: wave(liquid, height, time.current, false, reduced ? 0 : 1, width),
        back: wave(liquid, height, time.current, true, reduced ? 0 : 1, width),
      });
    const arrive = () => {
      if (rested.current) return;
      rested.current = true;
      rest.current?.();
    };
    if (reduced) {
      still(liquid, level(seconds));
      draw();
      arrive();
      return;
    }
    let last = 0,
      raf = 0,
      active = AppState.currentState === 'active';
    const animate = (ms: number) => {
      if (!last) last = ms - 17;
      const steps = Math.min(6, Math.floor((ms - last) * 0.06));
      if (steps > 0) {
        last = steps === 6 ? ms : last + steps / 0.06;
        for (let i = 0; i < steps; i++) {
          time.current += 1 / 60;
          follow(liquid, level(time.current), time.current);
        }
        draw();
        framed.current?.(time.current);
        if (time.current >= seconds) arrive();
      }
      raf = time.current < seconds || !settled(liquid) ? requestAnimationFrame(animate) : 0;
    };
    const start = () => {
      if (raf || !active) return;
      last = 0;
      raf = requestAnimationFrame(animate);
    };
    const stop = () => {
      cancelAnimationFrame(raf);
      raf = 0;
    };
    const appState = AppState.addEventListener('change', (state) => {
      active = state === 'active';
      if (active) start();
      else stop();
    });
    start();
    return () => {
      appState.remove();
      stop();
    };
  }, [size, level, seconds, reduced, liquid]);

  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setSize({ width, height });
      }}
    >
      {!!frame.front && (
        <Svg width={size.width} height={size.height}>
          {/* The tank's left edge becomes the bottom of the screen. */}
          <G transform={`translate(0 ${size.height}) rotate(-90)`}>
            <Path d={frame.back} fill={color} opacity={0.4} />
            <Path d={frame.front} fill={color} />
          </G>
        </Svg>
      )}
    </View>
  );
}
