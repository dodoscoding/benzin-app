import { useEffect, useState, useSyncExternalStore } from 'react';
import { SafeAreaView, StyleSheet } from 'react-native';
import { currentPopup, mountHost, subscribe, topHost } from './popup';
import { PopupCard } from './PopupCard';

/**
 * Where the popup is drawn: under the notch, over everything beside it. One stands at the root, and
 * one in every modal, which covers the root. Only the topmost draws.
 */
export function PopupHost({ root }: { root?: boolean }) {
  const [host] = useState(() => ({}));
  useEffect(() => mountHost(host, root), [host, root]);
  const popup = useSyncExternalStore(subscribe, currentPopup);
  const top = useSyncExternalStore(subscribe, () => topHost() === host);
  const [last, setLast] = useState(popup);
  // Kept after it closed, while it slides out. A covered host drops it at once.
  if (last !== popup && (popup || !top)) setLast(popup);
  if (!top || !last) return null;
  return (
    // Only the card takes touches.
    <SafeAreaView pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <PopupCard
        key={last.id}
        popup={last}
        leaving={!popup}
        onGone={() => setLast(undefined)}
      />
    </SafeAreaView>
  );
}
