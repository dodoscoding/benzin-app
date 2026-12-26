import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { type GestureResponderEvent, StyleSheet, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { createLiquid, follow, settled, splash, still, wave } from './tank';
import { useReducedMotion } from './useReducedMotion';

const TALL = 96;
const ROUND = 34;
/** Dark glass in both themes, so that white reads on the fuel and beside it. */
const GLASS = '#0f1621';
/** The fuel, brighter towards its surface. */
const FUEL = ['#0a5cf0', '#2f8ff5', '#5cc8fa'];
const AMOUNT_LEFT = 24;
const HANDLE = 40;
/** Drawn at one moment, so that the surface is a little uneven at rest without being animated. */
const STILL_TIME = 1.3;

/** A lying tank whose fuel is pulled sideways with a finger, or set with a tap. The amount stands in it. */
export function PullTank({
  level,
  before = 0,
  amount,
  amountWidth,
  onAmount,
  quarters,
  onPull,
  onHold,
  label,
  value,
  onStep,
}: {
  /** How full it is, from 0 to 1. */
  level: number;
  /** What was in the tank already. The fuel can't be pulled below it. */
  before?: number;
  /** Drawn in the fuel, or beside it while there is too little. It takes no touches itself. */
  amount: ReactNode;
  amountWidth: number;
  /** A tap on the amount, to type it. */
  onAmount?: () => void;
  /** Marks the quarters, as on a car's gauge. */
  quarters?: boolean;
  /** Where the finger pulls the fuel to. The caller decides how finely `level` follows. */
  onPull: (level: number) => void;
  /** Tells the page to stop scrolling while a finger pulls the fuel. */
  onHold: (active: boolean) => void;
  label: string;
  /** What VoiceOver reads as its value. */
  value: string;
  onStep: (step: -1 | 1) => void;
}) {
  const reduced = useReducedMotion();
  const id = useId();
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
  const short = frame.edge < 36;
  // Inside, there is room for the handle too.
  const amountLeft =
    frame.edge >= AMOUNT_LEFT + amountWidth + 36
      ? AMOUNT_LEFT
      : Math.max(0, Math.min(frame.edge + (short ? 30 : 18), width - amountWidth - 14));
  return (
    <View>
      {/* The fuel lights what is under it. */}
      {!short && <View style={[s.glow, { width: frame.edge - 40 }]} />}
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: value }}
        accessibilityActions={[
          { name: 'increment' },
          { name: 'decrement' },
          ...(onAmount ? [{ name: 'activate' }] : []),
        ]}
        onAccessibilityAction={({ nativeEvent: { actionName } }) => {
          if (actionName === 'activate') onAmount?.();
          else onStep(actionName === 'increment' ? 1 : -1);
        }}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={s.tank}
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
          if (touch.current && !touch.current.sideways && width) {
            const { at } = touch.current;
            if (onAmount && at > amountLeft - 10 && at < amountLeft + amountWidth + 10) onAmount();
            else pull(at / width);
          }
          release();
        }}
        onTouchCancel={release}
      >
        {width > 0 && (
          <Svg width={width} height={TALL} pointerEvents="none">
            <Defs>
              <ClipPath id={id + 'c'}>
                <Path d={frame.front || 'M0 0Z'} />
              </ClipPath>
              <LinearGradient
                id={id + 'f'}
                gradientUnits="userSpaceOnUse"
                x1={0}
                y1={0}
                x2={Math.max(1, frame.edge)}
                y2={0}
              >
                <Stop offset={0} stopColor={FUEL[0]} />
                <Stop offset={0.65} stopColor={FUEL[1]} />
                <Stop offset={1} stopColor={FUEL[2]} />
              </LinearGradient>
              <LinearGradient id={id + 's'} x1={0} y1={0} x2={0} y2={1}>
                <Stop offset={0} stopColor="#fff" stopOpacity={0.3} />
                <Stop offset={0.45} stopColor="#fff" stopOpacity={0.03} />
                <Stop offset={1} stopColor="#001a44" stopOpacity={0.3} />
              </LinearGradient>
            </Defs>
            <Path d={frame.back} fill={FUEL[1]} opacity={0.35} />
            <G clipPath={`url(#${id}c)`}>
              <Rect width={width} height={TALL} fill={`url(#${id}f)`} />
              {frame.bubbles.map((b, i) => (
                <Circle key={i} cx={b.x} cy={b.y} r={b.r} opacity={0.25} fill="#fff" />
              ))}
              <Rect width={width} height={TALL} fill={`url(#${id}s)`} />
            </G>
            {quarters &&
              [0.25, 0.5, 0.75].map((q) => {
                const long = q === 0.5 ? 16 : 10;
                return (
                  <Rect
                    key={q}
                    x={width * q - 1}
                    y={TALL - long}
                    width={2}
                    height={long}
                    fill="#fff"
                    opacity={0.45}
                  />
                );
              })}
            {/* The handle says that the fuel can be pulled. Beside the liquid when that is short. */}
            <Rect
              x={short ? frame.edge + 12 : frame.edge - 20}
              y={(TALL - HANDLE) / 2}
              width={5}
              height={HANDLE}
              rx={2.5}
              fill="#fff"
            />
            <Rect
              x={0.75}
              y={0.75}
              width={width - 1.5}
              height={TALL - 1.5}
              rx={ROUND - 0.75}
              fill="none"
              stroke="#fff"
              strokeWidth={1.5}
              strokeOpacity={0.14}
            />
          </Svg>
        )}
        {width > 0 && (
          <View pointerEvents="none" style={[s.amount, { left: amountLeft }]}>
            {amount}
          </View>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  tank: { height: TALL, overflow: 'hidden', backgroundColor: GLASS, borderRadius: ROUND },
  glow: {
    position: 'absolute',
    left: 20,
    bottom: 6,
    height: 40,
    borderRadius: 20,
    boxShadow: '0 12px 28px #2f8ff599',
  },
  amount: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
});
