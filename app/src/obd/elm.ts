/**
 * The commands of an ELM327 adapter, which nearly every OBD-II adapter understands, and the one
 * value this app reads from the car: the fuel tank level (service 01, PID 2F).
 */
export type Send = (command: string) => Promise<string>;

export type ObdProblem = 'noCar' | 'unsupported';

export class ObdError extends Error {
  constructor(readonly problem: ObdProblem) {
    super(problem);
  }
}

/** The data bytes of every answer to `request`, one for each computer in the car that replied. */
export function replies(response: string, request: string): number[][] {
  const head = '4' + request.slice(1); // an answer to 012F starts with 412F
  return response
    .split(/[\r\n]+/)
    .map((line) => line.replace(/\s/g, '').toUpperCase())
    .filter((line) => line.startsWith(head) && /^(?:[0-9A-F]{2})+$/.test(line))
    .map((line) =>
      (line.slice(head.length).match(/../g) ?? []).map((byte) => parseInt(byte, 16)),
    );
}

/** Resets the adapter and checks that the car answers. */
export async function startAdapter(send: Send) {
  // Reset, no echo, no line feeds, no spaces, no headers, find the car's protocol.
  for (const command of ['ATZ', 'ATE0', 'ATL0', 'ATS0', 'ATH0', 'ATSP0']) await send(command);
  if (replies(await send('0100'), '0100').length === 0) throw new ObdError('noCar');
}

const median = (values: number[]) => [...values].sort((a, b) => a - b)[values.length >> 1]!;

/** The tank level from 0 to 1. The middle of several samples, because fuel moves in the tank. */
export async function readFuelLevel(send: Send, samples = 5): Promise<number> {
  const levels: number[] = [];
  for (let i = 0; i < samples; i++) {
    const [data] = replies(await send('012F'), '012F');
    if (data?.[0] !== undefined) levels.push(data[0] / 255);
  }
  if (levels.length === 0) throw new ObdError('unsupported');
  return median(levels);
}
