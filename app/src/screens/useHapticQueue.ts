import { useEffect, useRef } from 'react';
import { tickTimes } from './tutorialExample';

/** Haptics one after the other, so that a fast drag or fill loses none. */
export function useHapticQueue() {
  const last = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  return (count: number, play: () => void) => {
    const now = Date.now();
    for (const at of tickTimes(count, now, last.current)) {
      last.current = at;
      timers.current.push(setTimeout(play, at - now));
    }
  };
}
