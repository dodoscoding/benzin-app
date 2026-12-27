import storage from 'expo-sqlite/kv-store';
import { WHEELS, type Wheel } from '../weather/advice';
import { readTyres, saveTyres } from '../weather/tyreStore';

const PREFIX = 'tyreSensors.';
/** Older values of the other wheels don't belong to the same measurement. */
const TOGETHER = 24 * 3600_000;
/** A moving wheel broadcasts often. */
const EVERY = 10_000;

/** `id` is this iPhone's own name for the sensor. The last pressure is in bar. */
export type Sensor = { id: string; bar: number; time: number };
export type Sensors = Record<Wheel, Sensor>;

export function readSensors(carId: number): Sensors | null {
  const text = storage.getItemSync(PREFIX + carId);
  return text ? (JSON.parse(text) as Sensors) : null;
}

const listeners = new Set<() => void>();
/** Told after every saved broadcast. */
export function onSensorsSaved(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** Saves the four, and as a measurement once all of them have been heard within a day. */
export function saveSensors(carId: number, sensors: Sensors) {
  storage.setItemSync(PREFIX + carId, JSON.stringify(sensors));
  const times = WHEELS.map((wheel) => sensors[wheel].time);
  const time = Math.min(...times);
  const tyres = readTyres(carId);
  const { measured, label } = tyres;
  if (Math.max(...times) - time <= TOGETHER && (!measured || time > measured.time)) {
    const [frontLeft, frontRight, rearLeft, rearRight] = WHEELS.map((wheel) => sensors[wheel].bar);
    saveTyres(carId, {
      ...tyres,
      measured: {
        frontLeft: frontLeft!,
        frontRight: frontRight!,
        rearLeft: rearLeft!,
        rearRight: rearRight!,
        unit: measured?.unit ?? label?.unit ?? 'bar',
        time,
        temperature: null,
        fromSensors: true,
      },
    });
  }
  listeners.forEach((listener) => listener());
}

const carsWithSensors = () =>
  storage
    .getAllKeysSync()
    .filter((key) => key.startsWith(PREFIX))
    .map((key) => Number(key.slice(PREFIX.length)));

export const anySensors = () => carsWithSensors().length > 0;

/** The car that this sensor is on, whichever car is the active one. */
export function carOf(id: string): { carId: number; sensors: Sensors; wheel: Wheel } | undefined {
  for (const carId of carsWithSensors()) {
    const sensors = readSensors(carId)!;
    const wheel = WHEELS.find((one) => sensors[one].id === id);
    if (wheel) return { carId, sensors, wheel };
  }
}

/** Keeps what a sensor of one of the cars says. Others, such as a neighbour's, are ignored. */
export function heard(id: string, bar: number, now = Date.now()) {
  const mine = carOf(id);
  if (!mine) return;
  const last = mine.sensors[mine.wheel];
  if (now - last.time < EVERY && Math.abs(bar - last.bar) < 0.1) return;
  saveSensors(mine.carId, { ...mine.sensors, [mine.wheel]: { id, bar, time: now } });
}

export function forgetSensorsOf(carId: number) {
  storage.removeItemSync(PREFIX + carId);
  listeners.forEach((listener) => listener());
}

export function forgetSensors() {
  carsWithSensors().forEach(forgetSensorsOf);
}
