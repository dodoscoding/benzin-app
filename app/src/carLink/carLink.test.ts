import { afterEach, describe, expect, it, vi } from 'vitest';
import * as bmw from './bmw';
import { levelFrom } from './reading';
import { volvoFuel } from './volvo';

const AT = '2026-12-20T10:00:00Z';
const proof = { verifier: 'verifier', challenge: 'challenge' };

function server(...answers: (object | number)[]) {
  const send = vi.fn(async (_url: string, _config?: RequestInit) => {
    const next = answers.shift()!;
    return typeof next === 'number' ? new Response('{}', { status: next }) : Response.json(next);
  });
  vi.stubGlobal('fetch', send);
  return send;
}
afterEach(() => vi.unstubAllGlobals());

describe('BMW', () => {
  it('keeps the verifier until the token request', async () => {
    const send = server(
      { device_code: 'd', user_code: 'U', verification_uri: 'https://customer.bmwgroup.com/x' },
      { access_token: 'a', refresh_token: 'r' },
    );
    const login = await bmw.startLogin('client-123', proof);
    expect(send.mock.calls[0]![1]!.body).not.toContain('verifier');
    expect(await bmw.finishLogin('client-123', login.deviceCode, proof)).toEqual({
      access: 'a',
      refresh: 'r',
    });
  });

  it('refuses a sign-in page that is not BMW’s', async () => {
    server({ device_code: 'd', verification_uri: 'https://bmw.com.example.org/' });
    await expect(bmw.startLogin('client-123', proof)).rejects.toThrow();
  });

  it('lists only cars of the main user', async () => {
    server([
      { vin: 'ONE', mappingType: 'PRIMARY' },
      { vin: 'TWO', mappingType: 'SECONDARY' },
    ]);
    expect(await bmw.ownCars('a')).toEqual(['ONE']);
  });

  it('reads the fuel with its own time', async () => {
    server({
      telematicData: {
        'vehicle.drivetrain.fuelSystem.remainingFuel': { value: '31.5', unit: 'l', timestamp: AT },
      },
    });
    expect(await bmw.fuel('a', 'VIN', 'c')).toEqual({ litres: 31.5, time: Date.parse(AT) });
  });

  it('does not take a missing value for an empty tank', async () => {
    for (const value of [null, undefined, '']) {
      server({
        telematicData: {
          'vehicle.drivetrain.fuelSystem.remainingFuel': { value, timestamp: AT },
        },
      });
      await expect(bmw.fuel('a', 'VIN', 'c')).rejects.toThrow(/bildirmiyor/);
    }
  });

  it('says when the daily limit is reached', async () => {
    server(429);
    await expect(bmw.ownCars('a')).rejects.toThrow(/sınırı/);
  });
});

it('reads Volvo’s first car', async () => {
  const send = server(
    { data: [{ vin: 'VIN1' }] },
    { data: { fuelAmount: { value: 40, unit: 'l', timestamp: AT } } },
  );
  expect(await volvoFuel('key', 'token')).toEqual({ litres: 40, time: Date.parse(AT) });
  expect(send.mock.calls[1]![0]).toContain('/VIN1/fuel');
});

describe('levelFrom', () => {
  const now = Date.parse(AT) + 1000;
  const report = { litres: 30, time: Date.parse(AT) };

  it('saves a report once, never above a full tank', () => {
    const reading = levelFrom(report, 60, [], now)!;
    expect(reading).toEqual({ time: report.time, level: 0.5 });
    expect(levelFrom(report, 60, [reading], now)).toBeNull();
    expect(levelFrom(report, 25, [], now)!.level).toBe(1);
  });
});
