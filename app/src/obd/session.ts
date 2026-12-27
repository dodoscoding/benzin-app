import { obdBluetooth, type ObdBluetooth } from '../../modules/obd-bluetooth';
import { readFuelLevel, startAdapter } from './elm';

let turn: Promise<unknown> = Promise.resolve();

/** One use of Bluetooth at a time: a scan or a connection would cut off the one before it. */
export function inTurn<T>(work: (obd: ObdBluetooth) => Promise<T>): Promise<T> {
  const result = turn.then(() => work(obdBluetooth()));
  turn = result.catch(() => {});
  return result;
}

/** Connects, reads the tank level from 0 to 1 and disconnects. */
export const readAdapter = (id: string) =>
  inTurn(async (obd) => {
    try {
      await obd.connect(id);
      await startAdapter(obd.send);
      return await readFuelLevel(obd.send);
    } finally {
      await obd.disconnect();
    }
  });
