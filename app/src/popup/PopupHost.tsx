import { useSyncExternalStore } from 'react';
import { SafeAreaView, StyleSheet } from 'react-native';
import { currentPopup, subscribe } from './popup';
import { PopupCard } from './PopupCard';

/** Where the popup is drawn: under the notch, over everything beside it. */
export function PopupHost() {
  const popup = useSyncExternalStore(subscribe, currentPopup);
  if (!popup) return null;
  return (
    // Only the card takes touches.
    <SafeAreaView pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <PopupCard key={popup.id} popup={popup} />
    </SafeAreaView>
  );
}
