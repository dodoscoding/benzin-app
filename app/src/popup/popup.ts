import { AccessibilityInfo } from 'react-native';
import { informed, popupClosed, refused, saved, warned } from '../haptics';
import { t } from '../i18n';

export type Kind = 'success' | 'info' | 'warning' | 'error';
export type PopupButton = { label: string; onPress: () => void };
/** A second line and a button are for warnings and errors. */
export type Popup = { kind: Kind; title: string; detail?: string; button?: PopupButton };
/** The one on screen. A new object, with its own number, for each time one is shown. */
export type Shown = Popup & { id: number };

/** How long each kind stays. An error stays until it is closed. */
const STAYS: Partial<Record<Kind, number>> = { success: 3000, info: 3000, warning: 5000 };
const HAPTICS = { success: saved, info: informed, warning: warned, error: refused };
/** How long the card takes to reach its place, where its haptic is played. */
export const LANDS_AFTER = 200;

let shown: Shown | undefined;
let last = 0;
let drawn = false;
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

function land({ kind, title, detail }: Popup) {
  HAPTICS[kind]();
  AccessibilityInfo.announceForAccessibility(detail ? `${title}. ${detail}` : title);
}

/** Takes the place of the popup that is showing, with a time of its own. */
export function showPopup(popup: Popup): void {
  stopTimers();
  // An error waits for the driver, so it always says how to close it.
  const button =
    popup.button ??
    (popup.kind === 'error' ? { label: t('Tamam'), onPress: () => {} } : undefined);
  const mine = (shown = { ...popup, button, id: ++last });
  drawn = false;
  const stays = STAYS[popup.kind];
  if (stays) leaving = setTimeout(closePopup, stays);
  emit();
  void Promise.all([
    asked(AccessibilityInfo.isReduceMotionEnabled()),
    asked(AccessibilityInfo.isScreenReaderEnabled()),
  ]).then(([still, read]) => {
    // Replaced or closed while iOS answered.
    if (shown !== mine) return;
    // With VoiceOver the button takes time to reach.
    if (read && mine.button) clearTimeout(leaving);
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

/** Takes away an error that no longer holds. Any other popup leaves in its own time. */
export function closeError(): void {
  if (shown?.kind === 'error') closePopup();
}

/** The driver swiped it away. */
export function swipeAway(): void {
  if (!shown) return;
  popupClosed();
  closePopup();
}

/** Closes first, so that the action can show a popup of its own. */
export function pressButton(): void {
  const button = shown?.button;
  closePopup();
  button?.onPress();
}

/** Whether a host has already brought the card in. The next one puts it in place as it is. */
export const wasDrawn = () => drawn;
export function markDrawn(): void {
  drawn = true;
}

const hosts: object[] = [];

/** The one that draws: the last mounted, as each modal covers what was there before it. */
export const topHost = () => hosts[hosts.length - 1];

/** Returns a function that unmounts it. The root lies below every other, however late it comes. */
export function mountHost(host: object, root = false): () => void {
  if (root) hosts.unshift(host);
  else hosts.push(host);
  emit();
  return () => {
    hosts.splice(hosts.indexOf(host), 1);
    emit();
  };
}
