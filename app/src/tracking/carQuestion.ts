import { lastUnknown, pending } from '../db/fleet';
import { subscribe } from '../db/changes';
import { number } from '../screens/trips';
import { askWhichCar, carQuestionAnswered } from '../stations/notifications';
import { note } from './trackingLog';

/**
 * Asks which car a trip was driven in when none was recognised, and takes the notification away once
 * no trip waits for an answer. Returns what to call after a trip was saved.
 */
export function followCarQuestions(): () => void {
  // One from before this launch may still be there.
  let open = true;
  subscribe(() => {
    if (open && !pending().length) {
      open = false;
      carQuestionAnswered();
    }
  });
  return () => {
    const trip = lastUnknown();
    if (!trip) return;
    open = true;
    note('carUnknown');
    askWhichCar(number(trip.distanceKm, 1));
  };
}
