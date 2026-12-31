import { checkVehicle, nameVehicle } from './autoVehicle';
import { bridge, onDriveAsked } from './routeSource';
import { recordNow } from './tracker';
import { note } from './trackingLog';

let answering = false;

/** Starts recording when an automation in Shortcuts asks for it, also when it launched the app. */
export function followAskedDrives(): void {
  onDriveAsked(() => void answer());
  void answer();
}

async function answer(): Promise<void> {
  const car: string | null | undefined = bridge?.driveAsked?.();
  if (car == null || answering) return;
  answering = true;
  try {
    note('askedToRecord');
    if (Number(car) > 0) nameVehicle(Number(car));
    await recordNow();
    checkVehicle();
  } catch (error) {
    console.warn('Drive not started', error);
  } finally {
    answering = false;
    bridge.driveAnswered(); // the automation waits for this
  }
}
