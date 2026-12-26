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
    expect((await bmw.carData('a', 'VIN', 'c')).fuel).toEqual({
      litres: 31.5,
      time: Date.parse(AT),
    });
  });

  it('does not take a missing value for an empty tank', async () => {
    for (const value of [null, undefined, '']) {
      server({
        telematicData: {
          'vehicle.drivetrain.fuelSystem.remainingFuel': { value, timestamp: AT },
        },
      });
      await expect(bmw.carData('a', 'VIN', 'c')).rejects.toThrow(/bildirmiyor/);
    }
  });

  it('reads four tyres and the car’s targets, in bar', async () => {
    const at = (value: string) => ({ value, unit: 'kPa', timestamp: AT });
    const telematicData: Record<string, object> = {};
    for (const [place, value] of [
      ['row1.wheel.left', '260'],
      ['row1.wheel.right', '250'],
      ['row2.wheel.left', '240'],
      ['row2.wheel.right', '230'],
    ]) {
      telematicData[`vehicle.chassis.axle.${place}.tire.pressure`] = at(value!);
      telematicData[`vehicle.chassis.axle.${place}.tire.pressureTarget`] = at('250');
    }
    server({ telematicData });
    expect(await bmw.carData('a', 'VIN', 'c')).toEqual({
      fuel: null,
      tyres: {
        time: Date.parse(AT),
        pressures: { frontLeft: 2.6, frontRight: 2.5, rearLeft: 2.4, rearRight: 2.3 },
        target: { front: 2.5, rear: 2.5 },
      },
    });
  });

  it('keeps the fuel when BMW refuses the tyre values', async () => {
    const send = server(400, { containerId: 'fuel-only' });
    expect(await bmw.createContainer('a')).toBe('fuel-only');
    expect(send.mock.calls[1]![1]!.body).not.toContain('tire');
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
