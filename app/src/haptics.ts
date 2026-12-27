import * as Haptics from 'expo-haptics';

// The only file that uses expo-haptics. iOS itself respects the driver's haptics setting, and a
// failure is nothing the driver needs to hear about.
function impact(style: Haptics.ImpactFeedbackStyle) {
  try {
    Haptics.impactAsync(style).catch(() => {});
  } catch {}
}

function tick() {
  try {
    Haptics.selectionAsync().catch(() => {});
  } catch {}
}

function notify(type: Haptics.NotificationFeedbackType) {
  try {
    Haptics.notificationAsync(type).catch(() => {});
  } catch {}
}

/** "Başla": one firm tap. */
export const startPressed = () => impact(Haptics.ImpactFeedbackStyle.Medium);

/** Liquid coming to rest: one very soft tap. */
export const liquidRested = () => impact(Haptics.ImpactFeedbackStyle.Soft);

/** Tutorial, driving: the range dropped, a light tick. */
export const rangeDropped = () => tick();

/** Tutorial: the car reached the petrol station, one soft tap. */
export const arrived = () => impact(Haptics.ImpactFeedbackStyle.Soft);

/** Tutorial, filling: a tick while filling, stronger as the tank gets full, and success at full. */
export function pumped(tick: 'light' | 'medium' | 'strong' | 'full') {
  if (tick === 'light') return impact(Haptics.ImpactFeedbackStyle.Light);
  if (tick === 'medium') return impact(Haptics.ImpactFeedbackStyle.Medium);
  if (tick === 'strong') return impact(Haptics.ImpactFeedbackStyle.Heavy);
  notify(Haptics.NotificationFeedbackType.Success);
}

/** The driver's choice changed something: one light tick. */
export const selected = () => tick();

/** What the driver entered is saved. */
export const saved = () => notify(Haptics.NotificationFeedbackType.Success);

/** It was refused or couldn't be saved; a message says why. */
export const refused = () => notify(Haptics.NotificationFeedbackType.Error);

/** The driver swiped a popup away. */
export const popupClosed = () => tick();

/** A popup that only tells something: one soft tap. */
export const informed = () => impact(Haptics.ImpactFeedbackStyle.Soft);

/** Something went through only in part, or can't be done just now. */
export const warned = () => notify(Haptics.NotificationFeedbackType.Warning);

/** A question before deleting opens. */
export const askingToDelete = () => notify(Haptics.NotificationFeedbackType.Warning);

/** The liquid in the tank bar is dragged: a tick, stronger the faster it goes. */
export function liquidMoved(strength: 'soft' | 'light' | 'medium') {
  if (strength === 'soft') return impact(Haptics.ImpactFeedbackStyle.Soft);
  if (strength === 'light') return impact(Haptics.ImpactFeedbackStyle.Light);
  impact(Haptics.ImpactFeedbackStyle.Medium);
}
