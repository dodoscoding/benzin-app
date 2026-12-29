// All distances and times of the station questions. Starting values, to be tuned with real drives.

export const SLOW_MPS = 20 / 3.6; // a stop begins below this speed
export const AT_STATION_M = 75;
export const LEFT_STATION_M = 150;
// A quick fill-up. A car that stands this near to the station for longer than a red light is not in
// traffic. Only the card asks about it, as the driver is gone by the time it is known.
export const AT_PUMP_M = 40;
export const QUICK_STOP_MS = 100_000;
export const DUE_AFTER_MS = 3 * 60_000;
// Points can arrive late, several at once. The wait lets one of them still cancel the notification.
export const NOTIFY_AHEAD_MS = 5000;
export const NOTIFY_LATE_MS = 3 * 60_000; // after this, the driver is no longer at the pump
export const TYPED_WITHIN_MS = 30 * 60_000; // before or after the stop
export const EXPIRES_AFTER_MS = 7 * 24 * 60 * 60_000;
