import { type ComponentRef, type Ref, useEffect, useRef, useState } from 'react';
import { AppState, View, type GestureResponderEvent } from 'react-native';
import { liquidMoved } from '../haptics';
import { type LiquidTicks, liquidTick, startTicks } from './liquidTicks';
import { tankDisplay } from './main';
import { TankGlow, TankLook, TankMarks, tankStyle } from './TankLook';
import { bubble, createLiquid, FULL, settled, step, still, sway, wave } from './tank';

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
  /** Tells the page to stop scrolling while a sideways drag plays with the liquid. */
  onSideways?: (active: boolean) => void;
}) {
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
  const [frame, setFrame] = useState({ front: '', back: '', edge: 0, bubbles: liquid.drops });
  useEffect(() => {
    if (!width || reduced === undefined) return;
    // Under the opening the liquid already stands where the opening lands.
    if (ref) still(liquid, target);
    // With Reduce Motion the surface lies still.
    const idles = !reduced && target > 0 && target < FULL;
    let last = 0,
      // When the idle waves began, and whether they grow again from a surface at rest.
      since = 0,
      grow = false,
      // Running for a touch's bubbles only, without idle waves.
      quiet = false,
      drawn = false,
      raf = 0,
      // Not yet 'active' at launch, or for a whole drive when iOS starts the app in the background.
      active = AppState.currentState === 'active';
    const animate = (ms: number) => {
      if (!last) last = ms - 17;
      if (!since) since = ms;
      const seconds = (ms - since) / 1000;
      const waves = idles && !quiet;
      const idle = waves ? sway(seconds) * (grow ? Math.min(1, seconds) : 1) : 0;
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
          edge: liquid.fraction * width,
          bubbles: liquid.drops.map(({ x, y, r }) => ({ x: x + Math.sin(y * 0.12) * 2, y, r })),
        });
      }
      const ended = !waves || sway(seconds) === 0;
      const moving = !ended || liquid.fraction !== target || !settled(liquid);
      if (ended) grow = true;
      raf = moving ? requestAnimationFrame(animate) : 0;
    };
    // A loop that already runs goes on as it is.
    const start = (touched = false) => {
      if (raf || !active) return;
      quiet = touched;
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
    play.current = () => start(true);
    start();
    return () => {
      play.current = null;
      appState.remove();
      stop();
    };
  }, [ref, target, width, reduced, liquid]);

  const push = (x: number, y: number, force: number) => {
    if (bubble(liquid, width, x, y, force)) play.current?.();
  };
  const release = () => {
    if (touch.current?.sideways) onSideways?.(false);
    touch.current = null;
  };
  // Another finger may be on the bar too, so look for the one that holds the liquid.
  const heldIn = ({ nativeEvent }: GestureResponderEvent) =>
    nativeEvent.changedTouches.find((t) => t.identifier === touch.current?.id);
  return (
    <View>
      <TankGlow edge={frame.edge} low={low} />
      <View
        ref={ref}
        accessible
        accessibilityRole="image"
        accessibilityLabel={label}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={tankStyle}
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
          push(e.locationX, e.locationY, 5);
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
          <TankLook width={width} low={low} {...frame}>
            <TankMarks width={width} quarters level={target} percent={percent} />
          </TankLook>
        )}
      </View>
    </View>
  );
}
