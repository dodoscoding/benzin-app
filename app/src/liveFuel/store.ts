import storage from 'expo-sqlite/kv-store';

export type Source = 'obd' | 'bmw' | 'account';
/**
 * How the last automatic reading from a source went, for the car it was for. The text is in the
 * language of that moment; the next reading writes it anew.
 */
export type Last = { time: number; carId: number; ok: boolean; text: string };
export type Adapter = { id: string; carId: number };

const ADAPTER = 'liveFuel.adapter';
const last = (source: Source) => 'liveFuel.last.' + source;

function read<T>(key: string): T | null {
  const text = storage.getItemSync(key);
  return text ? (JSON.parse(text) as T) : null;
}
const write = (key: string, value: unknown) => storage.setItemSync(key, JSON.stringify(value));

/** The adapter whose reading the driver has accepted once. Only this one is read by itself. */
export const rememberedAdapter = () => read<Adapter>(ADAPTER);
export const rememberAdapter = (adapter: Adapter) => write(ADAPTER, adapter);
export function forgetAdapter() {
  storage.removeItemSync(ADAPTER);
  storage.removeItemSync(last('obd'));
}

export const lastRead = (source: Source) => read<Last>(last(source));
export const saveLastRead = (source: Source, value: Last) => write(last(source), value);

export function forgetLiveFuel() {
  forgetAdapter();
  storage.removeItemSync(last('bmw'));
  storage.removeItemSync(last('account'));
}
