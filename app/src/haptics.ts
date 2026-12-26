import * as Haptics from 'expo-haptics';

// The only file that uses expo-haptics. iOS itself respects the driver's haptics setting, and a
// failure is nothing the driver needs to hear about.
function impact(style: Haptics.ImpactFeedbackStyle) {
  try {
    Haptics.impactAsync(style).catch(() => {});
  } catch {}
}

/** "Başla": one firm tap. */
export const startPressed = () => impact(Haptics.ImpactFeedbackStyle.Medium);

/** Liquid coming to rest: one very soft tap. */
export const liquidRested = () => impact(Haptics.ImpactFeedbackStyle.Soft);

/** Tutorial page 1: the range dropped by 10 km, a light tick. */
export function rangeDropped() {
  try {
    Haptics.selectionAsync().catch(() => {});
  } catch {}
}

/** Tutorial page 2: a tick while filling, stronger as the tank gets full, and success at full. */
export function pumped(tick: 'light' | 'medium' | 'strong' | 'full') {
  if (tick === 'light') return impact(Haptics.ImpactFeedbackStyle.Light);
  if (tick === 'medium') return impact(Haptics.ImpactFeedbackStyle.Medium);
  if (tick === 'strong') return impact(Haptics.ImpactFeedbackStyle.Heavy);
  try {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  } catch {}
}

/** Tutorial page 1: the trip is saved. */
export const tripSaved = () => impact(Haptics.ImpactFeedbackStyle.Light);

/** Tutorial page 3: the widget opens. */
export const widgetOpened = () => impact(Haptics.ImpactFeedbackStyle.Light);

/** The driver's choice changed something: one light tick. */
export function selected() {
  try {
    Haptics.selectionAsync().catch(() => {});
  } catch {}
}

function notify(type: Haptics.NotificationFeedbackType) {
  try {
    Haptics.notificationAsync(type).catch(() => {});
  } catch {}
}

/** What the driver entered is saved. */
export const saved = () => notify(Haptics.NotificationFeedbackType.Success);

/** It was refused or couldn't be saved; a message says why. */
export const refused = () => notify(Haptics.NotificationFeedbackType.Error);

/** A question before deleting opens. */
export const askingToDelete = () => notify(Haptics.NotificationFeedbackType.Warning);

/** The liquid in the tank bar is dragged: a tick, stronger the faster it goes. */
export function liquidMoved(strength: 'soft' | 'light' | 'medium') {
  if (strength === 'soft') return impact(Haptics.ImpactFeedbackStyle.Soft);
  if (strength === 'light') return impact(Haptics.ImpactFeedbackStyle.Light);
  impact(Haptics.ImpactFeedbackStyle.Medium);
}
