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

/** Tutorial page 1: the trip is saved. */
export const tripSaved = () => impact(Haptics.ImpactFeedbackStyle.Light);

/** Tutorial page 3: the widget opens. */
export const widgetOpened = () => impact(Haptics.ImpactFeedbackStyle.Light);
