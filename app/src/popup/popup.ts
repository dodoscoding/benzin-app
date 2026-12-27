import { AccessibilityInfo } from 'react-native';
import { popupClosed, saved } from '../haptics';

export type Popup = { kind: 'success'; title: string };
/** The one on screen. A new object, with its own number, for each time one is shown. */
export type Shown = Popup & { id: number };

/** How long the card takes to reach its place, where its haptic is played. */
export const LANDS_AFTER = 200;

let shown: Shown | undefined;
let last = 0;
let leaving: ReturnType<typeof setTimeout> | undefined;
let landing: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

export const currentPopup = () => shown;

/** Calls back after the popup changed. Returns a function that stops this. */
export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function stopTimers() {
  clearTimeout(leaving);
  clearTimeout(landing);
}

const asked = (question: Promise<boolean>) => question.catch(() => false);

function land({ title }: Popup) {
  saved();
  AccessibilityInfo.announceForAccessibility(title);
}

/** Takes the place of the popup that is showing, with a time of its own. */
export function showPopup(popup: Popup): void {
  stopTimers();
  const mine = (shown = { ...popup, id: ++last });
  leaving = setTimeout(closePopup, 3000);
  emit();
  void asked(AccessibilityInfo.isReduceMotionEnabled()).then((still) => {
    // Replaced or closed while iOS answered.
    if (shown !== mine) return;
    if (still) land(mine);
    else landing = setTimeout(land, LANDS_AFTER, mine);
  });
}

export function closePopup(): void {
  if (!shown) return;
  stopTimers();
  shown = undefined;
  emit();
}

/** The driver swiped it away. */
export function swipeAway(): void {
  if (!shown) return;
  popupClosed();
  closePopup();
}
