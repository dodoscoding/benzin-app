import { type ComponentRef, type Ref, useEffect, useRef, useState } from 'react';
import { AppState, View, type GestureResponderEvent } from 'react-native';
import Svg, { Path, Text, Rect, G, Defs, ClipPath, Circle } from 'react-native-svg';
import { liquidMoved } from '../haptics';
import { useColors } from './colors';
import { type LiquidTicks, liquidTick, startTicks } from './liquidTicks';
import { tankDisplay } from './main';
import { createLiquid, FULL, HEIGHT, settled, splash, step, still, sway, wave } from './tank';

/** The quarter marks and the percentage, as drawn once on the bar and once on its liquid. */
export function TankMarks({
  width,
  height = HEIGHT,
  level,
  percent,
  color,
}: {
  width: number;
  height?: number;
  level: number;
  percent: string | null;
  color: string;
}) {
  const labelX = level < 0.3 ? width * level + 20 : 22;
  return (
    <G fill={color}>
      {[0.25, 0.5, 0.75].map((q) => (
        <Rect
          key={q}
          x={width * q - 1}
          y={height - (q === 0.5 ? 22 : 14)}
          width={2}
          height={q === 0.5 ? 22 : 14}
        />
      ))}
      <Text
        x={0}
        y={0}
        transform={'translate(' + labelX + ' ' + (height - 30) + ') scale(1.22 1)'}
        fontWeight="600"
        fontSize={56}
      >
        {percent}
      </Text>
    </G>
  );
}

export function TankBar({
  ref,
  litres,
  capacity,
  low,
  estimated,
  standing,
  reduced,
  haptics,
  onSideways,
}: {
  /** Set while the opening plays: it lands on this bar, so the liquid starts at its level. */
  ref?: Ref<ComponentRef<typeof View>>;
  /** Null when unknown: the bar is empty, with no percentage. */
  litres: number | null;
  capacity: number;
  low: boolean;
  /** Writes the percentage as "about", as the tutorial does until its tank is full. */
  estimated?: boolean;
  /** The liquid stands at its level from the start, instead of rising from empty. */
  standing?: boolean;
  reduced?: boolean;
  /** Ticks under a sideways drag. The tutorial has its own haptics, so it leaves this off. */
  haptics?: boolean;
  /** Tells the page to stop scrolling while a sideways drag moves the liquid. */
  onSideways?: (active: boolean) => void;
}) {
  const c = useColors();
  const fill = low ? c.amber : c.accent,
    onFill = low ? c.onAmber : c.onAccent;
  const { target, percent, label } = tankDisplay(litres, capacity, estimated);
  const [width, setWidth] = useState(0);
  const [liquid] = useState(() => ({ ...createLiquid(), fraction: standing ? target : 0 }));
  const touch = useRef<{
    id: number | string;
    x: number;
    from: { x: number; y: number };
    sideways: boolean;
    /** When the finger last moved or landed. */
    at: number;
    ticks?: LiquidTicks;
  } | null>(null);
  const play = useRef<(() => void) | null>(null);
  const [frame, setFrame] = useState({ front: '', back: '', bubbles: liquid.drops });
  useEffect(() => {
    if (!width || reduced === undefined) return;
    // Under the opening the liquid already stands where the opening lands.
    if (ref) still(liquid, target);
    // With Reduce Motion the liquid rests until it is touched.
    const idles = !reduced && target > 0 && target < FULL;
    let last = 0,
      // When the idle waves began, and whether they grow again from a surface at rest.
      since = 0,
      grow = false,
      drawn = false,
      raf = 0,
      // Not yet 'active' at launch, or for a whole drive when iOS starts the app in the background.
      active = AppState.currentState === 'active';
    const animate = (ms: number) => {
      if (!last) last = ms - 17;
      if (!since) since = ms;
      const seconds = (ms - since) / 1000;
      const idle = idles ? sway(seconds) * (grow ? Math.min(1, seconds) : 1) : 0;
      const steps = Math.min(6, Math.floor((ms - last) * 0.06));
      // Drawing is what costs battery. At rest the surface moves less than half a point in 4 steps.
      const resting = liquid.fraction === target && settled(liquid);
      if (steps >= (resting && drawn ? 4 : 1)) {
        drawn = true;
        last = steps === 6 ? ms : last + steps / 0.06;
        const t = ms / 1000;
        if (reduced) liquid.fraction = target;
        for (let i = steps - 1; i >= 0; i--) step(liquid, target, t - i / 60);
        setFrame({
          front: wave(liquid, width, t, false, idle),
          back: wave(liquid, width, t, true, idle),
          bubbles: liquid.drops.map(({ x, y, r }) => ({ x: x + Math.sin(y * 0.12) * 2, y, r })),
        });
      }
      const ended = !idles || sway(seconds) === 0;
      const moving = !ended || liquid.fraction !== target || !settled(liquid);
      if (ended) grow = true;
      raf = moving ? requestAnimationFrame(animate) : 0;
    };
    const start = () => {
      if (raf || !active) return;
      last = 0;
      since = 0;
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
    play.current = start;
    start();
    return () => {
      play.current = null;
      appState.remove();
      stop();
    };
  }, [ref, target, width, reduced, liquid]);

  const push = (x: number, y: number, force: number) => {
    splash(liquid, width, x, y, force);
    play.current?.();
  };
  const release = () => {
    if (touch.current?.sideways) onSideways?.(false);
    touch.current = null;
  };
  // Another finger may be on the bar too, so look for the one that holds the liquid.
  const heldIn = ({ nativeEvent }: GestureResponderEvent) =>
    nativeEvent.changedTouches.find((t) => t.identifier === touch.current?.id);
  const marks = (color: string) => (
    <TankMarks width={width} level={target} percent={percent} color={color} />
  );
  return (
    <View
      ref={ref}
      accessible
      accessibilityRole="image"
      accessibilityLabel={label}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ height: HEIGHT, borderRadius: 38, overflow: 'hidden', backgroundColor: c.panel }}
      // Touch events, because React Native does not send pointer events on iOS.
      onTouchStart={({ nativeEvent: e }) => {
        if (target === 0) return;
        release();
        const from = { x: e.pageX, y: e.pageY };
        touch.current = {
          id: e.identifier,
          x: e.locationX,
          from,
          sideways: false,
          at: e.timestamp,
        };
        push(e.locationX, e.locationY, e.locationX < liquid.fraction * width ? 5 : -5);
      }}
      onTouchMove={(event) => {
        const held = touch.current,
          e = heldIn(event);
        if (!held || !e) return;
        if (!held.sideways) {
          // Decide once, before the page starts scrolling, which iOS does after about 10 points.
          const across = Math.abs(e.pageX - held.from.x),
            along = Math.abs(e.pageY - held.from.y);
          if (along > 4 && along >= across) return release();
          if (across > 4) {
            held.sideways = true;
            onSideways?.(true);
          }
        }
        if (haptics && held.sideways) {
          const before = held.ticks ?? startTicks(held.at);
          const { ticks, tick } = liquidTick(before, e.locationX - held.x, e.timestamp, target);
          held.ticks = ticks;
          if (tick) liquidMoved(tick);
        }
        held.at = e.timestamp;
        const force = (e.locationX - held.x) * 0.42;
        held.x = e.locationX;
        push(e.locationX, e.locationY, Math.max(-7, Math.min(7, force)));
      }}
      onTouchEnd={(event) => {
        if (heldIn(event)) release();
      }}
      onTouchCancel={release}
    >
      {width > 0 && (
        <Svg width={width} height={HEIGHT} pointerEvents="none">
          <Defs>
            <ClipPath id="liquid">
              <Path d={frame.front || 'M0 0Z'} />
            </ClipPath>
          </Defs>
          {marks(c.text)}
          {!!frame.back && <Path d={frame.back} fill={fill} opacity={0.4} />}
          <G clipPath="url(#liquid)">
            <Rect width={width} height={HEIGHT} fill={fill} />
            {frame.bubbles.map((b, i) => (
              <Circle key={i} cx={b.x} cy={b.y} r={b.r} opacity={0.28} fill={onFill} />
            ))}
            {marks(onFill)}
          </G>
        </Svg>
      )}
    </View>
  );
}
