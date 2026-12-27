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
  const popup = useSyncExternalStore(subscribe, () =>
    topHost() === host ? currentPopup() : undefined,
  );
  if (!popup) return null;
  return (
    // Only the card takes touches.
    <SafeAreaView pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <PopupCard key={popup.id} popup={popup} />
    </SafeAreaView>
  );
}
