/** When the liquid on the welcome screen has come to rest. */
export const RISE_SECONDS = 1.25;

/** The share of the screen the liquid covers, t seconds after the welcome screen came up. */
export function welcomeLevel(t: number, rest: number) {
  const p = Math.min(1, Math.max(0, (t - 0.35) / (RISE_SECONDS - 0.35)));
  return rest * (1 - (1 - p) ** 3);
}

/** Where the liquid rests: a little above `buttonSpace`, so that "Başla" stands in it. */
export function restLevel(screenHeight: number, buttonSpace: number) {
  return (screenHeight - buttonSpace - 24) / screenHeight;
}
