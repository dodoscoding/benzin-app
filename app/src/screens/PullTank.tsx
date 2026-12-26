import { useEffect, useId, useRef, useState } from 'react';
import { type GestureResponderEvent, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Line, Path, Rect, Text } from 'react-native-svg';
import { useColors } from './colors';
import { createLiquid, follow, settled, splash, still, wave } from './tank';
import { useReducedMotion } from './useReducedMotion';

const TALL = 64;
const HANDLE = 26;
/** Drawn at one moment, so that the surface is a little uneven at rest without being animated. */
const STILL_TIME = 1.3;

/** A lying tank whose fuel is pulled sideways with a finger, or set with a tap. */
export function PullTank({
  level,
  before = 0,
  onPull,
  onHold,
  label,
  value,
  onStep,
  ground,
  round,
}: {
  /** How full it is, from 0 to 1. */
  level: number;
  /** What was in the tank already. The fuel can't be pulled below it. */
  before?: number;
  /** Where the finger pulls the fuel to. The caller decides how finely `level` follows. */
  onPull: (level: number) => void;
  /** Tells the page to stop scrolling while a finger pulls the fuel. */
  onHold: (active: boolean) => void;
  label: string;
  /** What VoiceOver reads as its value. */
  value: string;
  onStep: (step: -1 | 1) => void;
  /** The colour of the empty part. */
  ground: string;
  /** Rounded ends, where the tank doesn't reach the edges of the screen. */
  round?: boolean;
}) {
  const c = useColors();
  const reduced = useReducedMotion();
  const clip = useId();
  const [width, setWidth] = useState(0);
  const [liquid] = useState(() => {
    const made = createLiquid();
    still(made, level);
    return made;
  });
  const draw = () => ({
    front: wave(liquid, width, STILL_TIME, false, 1, TALL),
    back: wave(liquid, width, STILL_TIME, true, 1, TALL),
    edge: liquid.fraction * width,
    bubbles: liquid.drops.map(({ x, y, r }) => ({ x, y, r })),
  });
  const [frame, setFrame] = useState(draw);
  /** Where the finger holds the fuel. The level itself moves in steps. */
  const [held, setHeld] = useState<number | null>(null);
  const touch = useRef<{
    id: number | string;
    from: { x: number; y: number };
    at: number;
    /** The fuel's place when the finger landed, so that it doesn't jump to the finger. */
    level: number;
    x: number;
    sideways: boolean;
  } | null>(null);
  const target = held ?? level;

  useEffect(() => {
    if (!width) return;
    let raf = 0;
    const animate = (ms: number) => {
      const gap = target - liquid.fraction;
      if (reduced) still(liquid, target);
      else follow(liquid, Math.abs(gap) < 0.001 ? target : liquid.fraction + gap * 0.3, ms / 1000);
      setFrame(draw());
      raf = liquid.fraction === target && settled(liquid) ? 0 : requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(raf);
    // `draw` only reads the liquid and the width.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, width, reduced, liquid]);

  const pull = (to: number) => {
    const next = Math.max(before, Math.min(1, to));
    setHeld(next);
    onPull(next);
  };
  const release = () => {
    if (touch.current?.sideways) onHold(false);
    touch.current = null;
    setHeld(null);
  };
  // Another finger may be on the tank too, so look for the one that pulls.
  const heldIn = ({ nativeEvent }: GestureResponderEvent) =>
    nativeEvent.changedTouches.find((t) => t.identifier === touch.current?.id);
  const marks = (color: string) =>
    [0.25, 0.5, 0.75].map((q) => {
      const long = q === 0.5 ? 18 : 11;
      return (
        <Rect key={q} x={width * q - 1} y={TALL - long} width={2} height={long} fill={color} />
      );
    });
  const start = before * width;
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: value }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => onStep(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{
        height: TALL,
        overflow: 'hidden',
        backgroundColor: ground,
        borderRadius: round ? 22 : 0,
      }}
      // Touch events, as on the tank bar of the main screen.
      onTouchStart={({ nativeEvent: e }) => {
        if (touch.current) return;
        touch.current = {
          id: e.identifier,
          from: { x: e.pageX, y: e.pageY },
          at: e.locationX,
          level,
          x: e.pageX,
          sideways: false,
        };
      }}
      onTouchMove={(event) => {
        const hold = touch.current,
          e = heldIn(event);
        if (!hold || !e || !width) return;
        const dx = e.pageX - hold.from.x,
          dy = e.pageY - hold.from.y;
        if (!hold.sideways) {
          // Decided once, before iOS starts to scroll the page.
          if (Math.abs(dy) > 4 && Math.abs(dy) >= Math.abs(dx)) return release();
          if (Math.abs(dx) <= 4) return;
          hold.sideways = true;
          onHold(true);
        }
        if (!reduced) {
          const force = Math.max(-3, Math.min(3, (e.pageX - hold.x) * 0.2));
          splash(liquid, width, liquid.fraction * width - 30, TALL / 2, force);
        }
        hold.x = e.pageX;
        pull(hold.level + dx / width);
      }}
      onTouchEnd={(event) => {
        if (!heldIn(event)) return;
        // A finger that stayed in place was a tap.
        if (touch.current && !touch.current.sideways && width) pull(touch.current.at / width);
        release();
      }}
      onTouchCancel={release}
    >
      {width > 0 && (
        <Svg width={width} height={TALL} pointerEvents="none">
          <Defs>
            <ClipPath id={clip}>
              <Path d={frame.front || 'M0 0Z'} />
            </ClipPath>
          </Defs>
          {marks(c.muted)}
          <Path d={frame.back} fill={c.accent} opacity={0.35} />
          <G clipPath={`url(#${clip})`}>
            <Rect width={width} height={TALL} fill={c.accent} />
            {frame.bubbles.map((b, i) => (
              <Circle key={i} cx={b.x} cy={b.y} r={b.r} opacity={0.28} fill={c.onAccent} />
            ))}
            {marks(c.onAccent)}
            {before > 0 && level > before && (
              <Line
                x1={start}
                x2={start}
                y1={0}
                y2={TALL}
                stroke={c.onAccent}
                strokeWidth={2}
                strokeDasharray="4 5"
                opacity={0.5}
              />
            )}
            {start > 64 && level > before && (
              <Text x={16} y={25} fontSize={13} fontWeight="600" fill={c.onAccent} opacity={0.7}>
                önce
              </Text>
            )}
          </G>
          {/* The handle says that the fuel can be pulled. Beside the liquid when that is short. */}
          <Rect
            x={frame.edge < 36 ? frame.edge + 12 : frame.edge - 20}
            y={(TALL - HANDLE) / 2}
            width={5}
            height={HANDLE}
            rx={2.5}
            fill={frame.edge < 36 ? c.accent : c.onAccent}
          />
        </Svg>
      )}
    </View>
  );
}
