import { type ReactNode, useEffect, useRef, useState } from 'react';
import { type GestureResponderEvent, StyleSheet, View } from 'react-native';
import { Rect } from 'react-native-svg';
import { TankGlow, TankLook, TankMarks, tankStyle } from './TankLook';
import { amountLeft, createLiquid, follow, HEIGHT, settled, splash, still, wave } from './tank';
import { useReducedMotion } from './useReducedMotion';

const HANDLE = 40;
/** Drawn at one moment, so that the surface is a little uneven at rest without being animated. */
const STILL_TIME = 1.3;

/** A lying tank whose fuel is pulled sideways with a finger, or set with a tap. The amount stands in it. */
export function PullTank({
  level,
  before = 0,
  amount,
  amountWidth,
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
  const [width, setWidth] = useState(0);
  const [liquid] = useState(() => {
    const made = createLiquid();
    still(made, level);
    return made;
  });
  const draw = () => ({
    front: wave(liquid, width, STILL_TIME),
    back: wave(liquid, width, STILL_TIME, true),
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
  return (
    <View>
      <TankGlow edge={frame.edge} />
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ text: value }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => onStep(e.nativeEvent.actionName === 'increment' ? 1 : -1)}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={tankStyle}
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
            splash(liquid, width, liquid.fraction * width - 30, HEIGHT / 2, force);
          }
          hold.x = e.pageX;
          pull(hold.level + dx / width);
        }}
        onTouchEnd={(event) => {
          if (!heldIn(event)) return;
          // A finger that stayed in place was a tap.
          if (touch.current && !touch.current.sideways && width) {
            // The fuel that is in already isn't a place to pull to.
            const to = touch.current.at / width;
            if (to > before) pull(to);
          }
          release();
        }}
        onTouchCancel={release}
      >
        {width > 0 && (
          <TankLook width={width} {...frame}>
            <TankMarks width={width} quarters={quarters} />
            {/* The handle says that the fuel can be pulled. Beside the liquid when that is short. */}
            <Rect
              x={short ? frame.edge + 12 : frame.edge - 20}
              y={(HEIGHT - HANDLE) / 2}
              width={5}
              height={HANDLE}
              rx={2.5}
              fill="#fff"
            />
          </TankLook>
        )}
        {width > 0 && (
          <View
            pointerEvents="none"
            style={[s.amount, { left: amountLeft(frame.edge, width, amountWidth, true) }]}
          >
            {amount}
          </View>
        )}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  amount: { position: 'absolute', top: 0, bottom: 0, justifyContent: 'center' },
});
