import { afterEach, describe, expect, it, vi } from 'vitest';
import * as bmw from './bmw';
import { levelFrom } from './reading';
import { pleosCars, pleosData } from './pleos';
import { smartcarCars, smartcarData } from './smartcar';
import { skodaData } from './skoda';
import { finishVolvoLogin, volvoCars, volvoCode, volvoData, volvoLoginUrl } from './volvo';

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

describe('Volvo', () => {
  const keys = { apiKey: 'key', clientId: 'id', secret: 's' };

  it('takes the code only from the address of its own sign-in', () => {
    const url = volvoLoginUrl('id', 'mine', proof);
    expect(url).toContain('state=mine');
    expect(url).not.toContain('verifier');
    expect(volvoCode(' https://localhost/fuellog?state=mine&code=a%2Fb ', 'mine')).toBe('a/b');
    expect(() => volvoCode('https://localhost/fuellog?state=other&code=a', 'mine')).toThrow();
    expect(() => volvoCode('https://localhost/fuellog', 'mine')).toThrow();
  });

  it('signs in and reads the litres of a car', async () => {
    const send = server(
      { access_token: 'a', refresh_token: 'r' },
      { data: [{ vin: 'VIN1' }] },
      { data: { fuelAmount: { value: 40, unit: 'l', timestamp: AT } } },
    );
    expect(await finishVolvoLogin(keys, 'code', proof)).toEqual({ access: 'a', refresh: 'r' });
    expect(send.mock.calls[0]![1]!.body).toContain('code_verifier=verifier');
    expect(await volvoCars('key', 'a')).toEqual(['VIN1']);
    expect(await volvoData('key', 'a', 'VIN1')).toEqual({
      fuel: { litres: 40, time: Date.parse(AT) },
      tyres: null,
    });
  });
});

describe('Hyundai and Kia', () => {
  const keys = { brand: 'kia' as const, clientId: 'id', secret: 's' };
  const token = { data: { accessToken: 'a' } };
  const status = (unit: string, value: number) => ({
    data: { timestamp: AT, tire: [0, 1].map(() => ({ left: value, right: value, unit })) },
  });

  it('lists the cars of the key', async () => {
    const send = server(token, { data: [{ vin: 'V', nickname: 'Kızıl' }] });
    expect(await pleosCars(keys)).toEqual([{ vin: 'V', name: 'Kızıl' }]);
    expect(send.mock.calls[1]![1]!.headers).toMatchObject({ Brand: 'kia' });
  });

  it('reads the level and the tyres in each unit', async () => {
    for (const [unit, value, bar] of [
      ['psi', 36, 2.48],
      ['kpa', 50, 2.5],
      ['bar', 24, 2.4],
    ] as const) {
      server(token, { data: { timestamp: AT, engine: { fuelLevel: 62 } } }, status(unit, value));
      const { fuel, tyres } = await pleosData(keys, 'V');
      expect(fuel).toEqual({ level: 0.62, time: Date.parse(AT) });
      expect(tyres!.pressures.rearRight).toBeCloseTo(bar, 2);
    }
  });

  it('takes neither an unknown level nor an invalid pressure for a value', async () => {
    const engine = (fuelLevel: number | null) => ({
      data: { timestamp: AT, engine: { fuelLevel } },
    });
    server(token, engine(50), status('psi', 255));
    expect((await pleosData(keys, 'V')).tyres).toBeNull();
    for (const level of [null, 0]) {
      server(token, engine(level), status('psi', 255));
      await expect(pleosData(keys, 'V')).rejects.toThrow(/bildirmiyor/);
    }
  });

  it('keeps one of the two when the other fails', async () => {
    server(token, 500, status('bar', 24));
    expect(await pleosData(keys, 'V')).toMatchObject({
      fuel: null,
      tyres: { time: Date.parse(AT) },
    });
  });
});

describe('levelFrom', () => {
  const now = Date.parse(AT) + 1000;
  const report = { litres: 30, time: Date.parse(AT) };

  it('saves a report once, never above a full tank', () => {
    const reading = levelFrom(report, 60, [], now)!;
    expect(reading).toEqual({ time: report.time, level: 0.5 });
    expect(levelFrom(report, 60, [reading], now)).toBeNull();
    expect(levelFrom(report, 25, [], now)!.level).toBe(1);
    expect(levelFrom({ level: 0.3, time: report.time }, 60, [], now)!.level).toBe(0.3);
  });
});

describe('Škoda', () => {
  const answer = (fuelStatus: unknown) =>
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ vehicle: { fuelStatus } }))),
    );

  it('reads the engine that burns fuel', async () => {
    answer({
      primaryEngineRange: { engineType: 'ELECTRIC', currentFuelLevelInPercent: 90 },
      secondaryEngineRange: { engineType: 'GASOLINE', currentFuelLevelInPercent: 48 },
      carCapturedTimestamp: '2026-12-01T10:00:00Z',
    });
    expect(await skodaData('key', 'V')).toEqual({
      fuel: { level: 0.48, time: Date.parse('2026-12-01T10:00:00Z') },
      tyres: null,
    });
  });

  it('says so when the car reports no fuel', async () => {
    answer({ primaryEngineRange: { engineType: 'ELECTRIC' } });
    await expect(skodaData('key', 'V')).rejects.toThrow(/bildirmiyor/);
  });
});

describe('Smartcar', () => {
  const keys = { clientId: 'c', secret: 's' };
  const car = { vehicle: 'v', user: 'u' };
  const signal = (body: object) => ({ data: { attributes: { body }, meta: { oemUpdatedAt: AT } } });
  const wheels = (unit: string, pressure: number) => ({
    unit,
    values: [0, 1].flatMap((row) =>
      [0, 1].map((column) => ({ row, column, tirePressure: pressure + row })),
    ),
  });
  const answers = (signals: Record<string, object>) => {
    const send = vi.fn(async (url: string, _config?: RequestInit) => {
      if (url.includes('iam.')) return Response.json({ access_token: 'a' });
      const found = signals[url.split('/').pop()!];
      return found ? Response.json(found) : new Response('{}', { status: 404 });
    });
    vi.stubGlobal('fetch', send);
    return send;
  };

  it('lists the linked cars', async () => {
    answers({
      connections: {
        data: [
          {
            attributes: { vehicle: { make: 'FORD', model: 'Focus', year: 2019 } },
            relationships: { vehicle: { data: { id: 'v' } }, user: { data: { id: 'u' } } },
          },
        ],
      },
    });
    expect(await smartcarCars(keys)).toEqual([{ ...car, name: 'FORD Focus 2019' }]);
  });

  it('reads fuel and tyres for the car’s own user', async () => {
    const send = answers({
      'internalcombustionengine-fuellevel': signal({ value: 65, unit: 'percent' }),
      'wheel-tires': signal(wheels('kPa', 230)),
    });
    const time = Date.parse(AT);
    expect(await smartcarData(keys, car)).toEqual({
      fuel: { level: 0.65, time },
      tyres: {
        time,
        pressures: { frontLeft: 2.3, frontRight: 2.3, rearLeft: 2.31, rearRight: 2.31 },
      },
    });
    expect(send.mock.lastCall![1]!.headers).toMatchObject({ 'sc-user-id': 'u' });
  });

  it('takes one without the other, and says so when both are missing', async () => {
    answers({ 'internalcombustionengine-amountremaining': signal({ value: 30, unit: 'liters' }) });
    expect(await smartcarData(keys, car)).toMatchObject({ fuel: { litres: 30 }, tyres: null });
    answers({ 'wheel-tires': signal(wheels('kPa', 32)) });
    await expect(smartcarData(keys, car)).rejects.toThrow(/vermedi/);
  });
});
