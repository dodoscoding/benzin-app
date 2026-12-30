import Storage from 'expo-sqlite/kv-store';
import type { LocationProblem } from './locationProblem';
import type { TripProblem } from './trip';

/** What tracking did, without any position: tells at which step a drive was lost. */
export type TrackingStep =
  | 'opened'
  | 'woken' // iOS launched the app without a screen
  | 'setupFailed'
  | 'started'
  | 'on' // it was running already
  | 'switchedOff'
  | 'askedToRecord' // an automation in Shortcuts, as the car connected
  | 'moving'
  | 'movingByPosition' // the report of the start was missed
  | 'waitingInCar' // it stands, and the phone is still connected to it
  | 'saved'
  | 'carUnknown' // the trip just saved went to the car on the main screen
  | 'parkedWithoutPositions'
  | 'locationError'
  | `dropped:${TripProblem}`
  | `problem:${LocationProblem | 'none'}`;

export type TrackingNote = { at: number; step: TrackingStep; km?: number; points?: number };

const KEY = 'trackingLog';
const KEPT = 80;
/** The same step again within this time tells nothing new. */
const REPEAT_MS = 10 * 60_000;

/** The newest first. A log that can't be read counts as empty. */
export function trackingLog(): TrackingNote[] {
  try {
    const kept: unknown = JSON.parse(Storage.getItemSync(KEY) ?? '[]');
    return Array.isArray(kept) ? kept : [];
  } catch (error) {
    console.warn('Tracking log not read', error);
    return [];
  }
}

/** Never fails, as it must not stop what it describes. */
export function note(step: TrackingStep, facts: { km?: number; points?: number } = {}): void {
  try {
    const at = Date.now();
    const log = trackingLog();
    const isTrip = step === 'saved' || step.startsWith('dropped:');
    if (!isTrip && log[0]?.step === step && Math.abs(at - log[0].at) < REPEAT_MS) return;
    Storage.setItemSync(KEY, JSON.stringify([{ at, step, ...facts }, ...log].slice(0, KEPT)));
  } catch (error) {
    console.warn('Tracking log not written', error);
  }
}

export const forgetTrackingLog = () => Storage.removeItemSync(KEY);
