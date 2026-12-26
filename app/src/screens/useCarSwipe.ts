import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Animated, PanResponder } from 'react-native';
import { swipeTarget } from './swipe';

/** A finger that lifts this long after it last moved has no speed left. */
const HELD_MS = 100;

type Options = {
  activeId?: number;
  /** The cars in list order. Empty when there is nothing to swipe to. */
  cars: readonly number[];
  width: number;
  reduced?: boolean;
  changeCar: (id: number) => void;
  onCarChanged: () => void;
};

/**
 * The finger's part. It lives outside React's rendering, as a PanResponder keeps its handlers for a
 * whole drag, so they ask `now` for what the screen currently shows.
 */
function createSwipe(
  x: Animated.Value,
  onHold: (held: boolean) => void,
  onArrival: (arrival: { side: number }) => void,
) {
  let now: Options;
  // The car open when the finger took hold, and when the finger last moved.
  let drag: { from?: number; at: number } | null = null;
  // The swipe whose car is still sliding out.
  let leaving: object | null = null;
  let upAndDown = false;
  const putBack = () => {
    Animated.spring(x, { toValue: 0, bounciness: 0, useNativeDriver: true }).start();
  };
  const letGo = () => {
    const held = drag;
    drag = null;
    onHold(false);
    return held;
  };
  const responder = PanResponder.create({
    onStartShouldSetPanResponderCapture: (e) => {
      if (e.nativeEvent.touches.length === 1) upAndDown = false;
      return false;
    },
    // Judged once at the start, as on the tank bar, before the page starts scrolling.
    onMoveShouldSetPanResponder: (_, { dx, dy }) => {
      if (upAndDown || leaving || now.cars.length < 2) return false;
      const across = Math.abs(dx),
        along = Math.abs(dy);
      if (along > 4 && along >= across) upAndDown = true;
      return !upAndDown && across > 4;
    },
    onPanResponderGrant: (e) => {
      x.setValue(0);
      drag = { from: now.activeId, at: e.nativeEvent.timestamp };
      onHold(true);
    },
    onPanResponderMove: (e, { dx }) => {
      if (!drag) return;
      drag.at = e.nativeEvent.timestamp;
      if (now.reduced === false && drag.from === now.activeId) x.setValue(dx);
    },
    onPanResponderRelease: (e, { dx, vx }) => {
      const held = letGo();
      const { activeId: from, cars, width, reduced, changeCar } = now;
      if (!held || held.from !== from) return x.setValue(0);
      const velocity = e.nativeEvent.timestamp - held.at > HELD_MS ? 0 : vx;
      const id = swipeTarget(dx, velocity, width, cars, from);
      if (id === null) return putBack();
      if (reduced !== false) {
        x.setValue(0);
        return changeCar(id);
      }
      const swipe = (leaving = {});
      const side = Math.sign(dx);
      Animated.timing(x, { toValue: side * width, duration: 120, useNativeDriver: true }).start(
        ({ finished }) => {
          if (leaving !== swipe) return;
          leaving = null;
          // Cut short, or the car or the list changed before the app could say so.
          if (!finished || now.activeId !== from || !now.cars.includes(id)) return x.setValue(0);
          now.changeCar(id);
          onArrival({ side: -side });
        },
      );
    },
    onPanResponderTerminationRequest: () => false,
    onPanResponderTerminate: () => {
      letGo();
      putBack();
    },
  });
  return {
    panHandlers: responder.panHandlers,
    update: (options: Options) => {
      now = options;
    },
    carChanged: () => now.onCarChanged(),
    /** Brings the car on screen from the given side. */
    arrive: (side: number) => {
      x.setValue(side * now.width);
      Animated.timing(x, { toValue: 0, duration: 200, useNativeDriver: true }).start();
    },
    /** Forgets a swipe under way and puts the car in its place. */
    drop: () => {
      leaving = null;
      x.stopAnimation();
      x.setValue(0);
    },
  };
}

/**
 * The car image's movement: it follows a sideways drag to another car, and slides in the car that
 * anything else opened. Only transforms and opacity move, so that the road stays.
 */
export function useCarSwipe(options: Options) {
  const { activeId, reduced } = options;
  const [x] = useState(() => new Animated.Value(0));
  const [progress] = useState(() => new Animated.Value(1));
  const [swiping, setSwiping] = useState(false);
  // Set once a swiped car has left the screen: the side the next one comes from.
  const [arrival, setArrival] = useState<{ side: number }>();
  const [swipe] = useState(() => createSwipe(x, setSwiping, setArrival));
  const arrived = useRef(arrival);
  const previous = useRef(activeId);

  useLayoutEffect(() => swipe.update(options));
  useLayoutEffect(() => {
    const changed = previous.current !== activeId;
    previous.current = activeId;
    if (changed) swipe.carChanged();
    if (arrival && arrived.current !== arrival) {
      arrived.current = arrival;
      return swipe.arrive(arrival.side);
    }
    if (!changed) return;
    // The app or a button changed the car: a swipe still under way is dropped.
    swipe.drop();
    if (reduced !== false) return;
    progress.setValue(0);
    const transition = Animated.timing(progress, {
      toValue: 1,
      duration: 270,
      useNativeDriver: true,
    });
    transition.start();
    return () => {
      transition.stop();
      progress.setValue(1);
    };
  }, [activeId, arrival, progress, reduced, swipe]);
  useEffect(() => swipe.drop, [swipe]);

  return {
    panHandlers: swipe.panHandlers,
    /** While true the page must not scroll. */
    swiping,
    /** Follows the finger. It goes on the car image alone, with the panHandlers. */
    swipeStyle: { transform: [{ translateX: x }] },
    /** Slides the car in after the arrow, the list or the app changed it. */
    style: {
      opacity: progress,
      transform: [
        { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [32, 0] }) },
      ],
    },
  };
}
