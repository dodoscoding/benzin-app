import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { openingAfter, type Page } from './pages';

/**
 * Wires openingAfter to the app's states, the taps and what is open. `tapWaiting` says that a
 * notification launched the app.
 */
export function useOpening(page: Page, tapWaiting: () => boolean) {
  const [memory, setMemory] = useState(() =>
    openingAfter(
      { opening: undefined, seen: false, tapped: tapWaiting() },
      { state: AppState.currentState ?? 'unknown', now: 0, page, busy: false },
    ),
  );
  // Leaving the main screen ends it for good.
  if (memory.opening && page !== 'car') setMemory({ ...memory, opening: undefined });

  const busy = useRef(false);
  const current = useRef(page);
  useEffect(() => {
    current.current = page;
  });

  useEffect(() => {
    const report = (state: string) => {
      const change = { state, now: Date.now(), page: current.current, busy: busy.current };
      setMemory((before) => openingAfter(before, change));
    };
    const appState = AppState.addEventListener('change', report);
    // In case it became active before this listened.
    if (AppState.currentState === 'active') report('active');
    return () => appState.remove();
  }, []);

  return {
    opening: memory.opening,
    /** Also seen: a tap can end the waiting black screen before the app is active. */
    onOpened: useCallback(
      () => setMemory((m) => ({ ...m, opening: undefined, seen: true })),
      [],
    ),
    /** A notification's tap ends it at once, and keeps it away on the way back. */
    onTapped: useCallback(() => setMemory((m) => ({ ...m, opening: undefined, tapped: true })), []),
    onBusy: useCallback((value: boolean) => {
      busy.current = value;
    }, []),
  };
}
