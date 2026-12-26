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

/** Tutorial, driving: the range dropped, a light tick. */
export function rangeDropped() {
  try {
    Haptics.selectionAsync().catch(() => {});
  } catch {}
}

/** Tutorial: the car reached the petrol station, one soft tap. */
export const arrived = () => impact(Haptics.ImpactFeedbackStyle.Soft);

/** Tutorial, filling: a tick while filling, stronger as the tank gets full, and success at full. */
export function pumped(tick: 'light' | 'medium' | 'strong' | 'full') {
  if (tick === 'light') return impact(Haptics.ImpactFeedbackStyle.Light);
  if (tick === 'medium') return impact(Haptics.ImpactFeedbackStyle.Medium);
  if (tick === 'strong') return impact(Haptics.ImpactFeedbackStyle.Heavy);
  try {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  } catch {}
}
