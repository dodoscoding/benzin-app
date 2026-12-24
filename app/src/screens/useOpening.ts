import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { openingNow, type Page } from './pages';

/**
 * Keeps what openingNow asks for: whether the app was on screen yet, since when it is away, what
 * was tapped meanwhile and what is open. `tapWaiting` says that a notification launched the app.
 */
export function useOpening(page: Page, tapWaiting: () => boolean) {
  const [first] = useState(() => ({
    // iOS starts the app in the background for a trip.
    onScreen: AppState.currentState !== 'background',
    tapped: tapWaiting(),
  }));
  const [opening, setOpening] = useState(() =>
    openingNow({ ...first, page, seen: false, awayMs: 0, busy: false }),
  );
  // Leaving the main screen ends it for good.
  if (opening && page !== 'car') setOpening(undefined);

  const seen = useRef(first.onScreen);
  const leftAt = useRef<number>(undefined);
  const tapped = useRef(first.tapped);
  const busy = useRef(false);
  const current = useRef(page);
  useEffect(() => {
    current.current = page;
  });

  useEffect(() => {
    const arrive = () => {
      // Without a time of leaving it never left: Notification Center and the app switcher.
      if (seen.current && leftAt.current === undefined) return;
      setOpening(
        openingNow({
          page: current.current,
          onScreen: true,
          seen: seen.current,
          awayMs: Date.now() - (leftAt.current ?? 0),
          tapped: tapped.current,
          busy: busy.current,
        }),
      );
      seen.current = true;
      leftAt.current = undefined;
    };
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') arrive();
      // A start in the background reports 'background' again just before it is first seen.
      else if (state === 'background' && seen.current) {
        leftAt.current = Date.now();
        tapped.current = false;
        setOpening(undefined);
      }
    });
    // In case it became active before this listened.
    if (!seen.current && AppState.currentState === 'active') arrive();
    return () => appState.remove();
  }, []);

  return {
    opening,
    onOpened: useCallback(() => setOpening(undefined), []),
    /** A notification's tap ends it at once, and keeps it away on the way back. */
    onTapped: useCallback(() => {
      tapped.current = true;
      setOpening(undefined);
    }, []),
    onBusy: useCallback((value: boolean) => {
      busy.current = value;
    }, []),
  };
}
