import { describe, expect, it } from 'vitest';
import { readFuelLevel, replies, startAdapter } from './elm';

/** An adapter that answers each command from a list, repeating the last answer. */
function adapter(answers: Record<string, string[]>) {
  const sent: string[] = [];
  const send = async (command: string) => {
    sent.push(command);
    const list = answers[command];
    if (!list) return 'OK\r\r';
    return list.length > 1 ? list.shift()! : list[0]!;
  };
  return { send, sent };
}

describe('replies', () => {
  it('reads answers with or without spaces, from several computers', () => {
    expect(replies('41 2F 80\r412F7F\r\r', '012F')).toEqual([[0x80], [0x7f]]);
  });

  it('ignores the adapter’s own messages', () => {
    for (const text of ['NO DATA', 'SEARCHING...', 'UNABLE TO CONNECT', '?', '412F8'])
      expect(replies(text + '\r\r', '012F')).toEqual([]);
  });
});

describe('startAdapter', () => {
  it('sets the adapter up and then asks the car', async () => {
    const { send, sent } = adapter({ '0100': ['SEARCHING...\r4100BE1FA813\r'] });
    await startAdapter(send);
    expect(sent).toEqual(['ATZ', 'ATE0', 'ATL0', 'ATS0', 'ATH0', 'ATSP0', '0100']);
  });

  it('fails when the car does not answer', async () => {
    const { send } = adapter({ '0100': ['UNABLE TO CONNECT\r'] });
    await expect(startAdapter(send)).rejects.toMatchObject({ problem: 'noCar' });
  });
});

describe('readFuelLevel', () => {
  it('takes the middle of the samples', async () => {
    const { send } = adapter({ '012F': ['412F00\r', '412F80\r', '412FFF\r', 'NO DATA\r', '412F80\r'] });
    expect(await readFuelLevel(send)).toBeCloseTo(128 / 255);
  });

  it('says so when the car has no fuel level', async () => {
    const { send } = adapter({ '012F': ['NO DATA\r'] });
    await expect(readFuelLevel(send)).rejects.toMatchObject({ problem: 'unsupported' });
  });
});
