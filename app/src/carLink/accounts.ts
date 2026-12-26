/** Makers' accounts: one for each car, in the Keychain. */
import * as SecureStore from 'expo-secure-store';
import storage from 'expo-sqlite/kv-store';
import { fleet } from '../db/fleet';
import { t } from '../i18n';
import * as bmw from './bmw';
import { LinkError, type CarData } from './http';
import { pleosData, type PleosKeys } from './pleos';
import { skodaData } from './skoda';
import { refreshVolvo, volvoData, type VolvoKeys } from './volvo';

/** `maker` is the brand it was linked as, since brands may share a service. */
export type Account = { maker?: string } & (
  | { api: 'bmw'; vin: string; clientId: string; refresh: string; containerId: string }
  | ({ api: 'pleos'; vin: string } & PleosKeys)
  | { api: 'skoda'; vin: string; apiKey: string }
  | ({ api: 'volvo'; vin: string; refresh: string } & VolvoKeys)
);

const key = (carId: number) => 'carLink.car.' + carId;
/** Which cars have one: the Keychain can't be listed, and it outlives the app. */
const CARS = 'carLink.cars';
const linked = (): number[] => JSON.parse(storage.getItemSync(CARS) ?? '[]');
const setLinked = (cars: number[]) => storage.setItemSync(CARS, JSON.stringify(cars));

export const hasAccount = (carId: number) => linked().includes(carId);

/** Where a BMW used to have its account, before every car got one here. */
const OLD_BMW = 'carLink.bmw';

let era = 0;

export async function readAccount(carId: number): Promise<Account | null> {
  if (!linked().includes(carId)) return null;
  const text = await SecureStore.getItemAsync(key(carId));
  const account = text ? JSON.parse(text) : null;
  // Smartcar was tried in test builds only.
  if (account?.api === 'smartcar') {
    await forgetAccount(carId);
    return null;
  }
  return account as Account | null;
}

export async function saveAccount(carId: number, account: Account): Promise<void> {
  // Noted first, so that whatever reaches the Keychain can be found and deleted.
  setLinked([...new Set([...linked(), carId])]);
  await SecureStore.setItemAsync(key(carId), JSON.stringify(account), {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}

export async function forgetAccount(carId: number): Promise<void> {
  era++;
  await SecureStore.deleteItemAsync(key(carId));
  setLinked(linked().filter((id) => id !== carId));
}

export async function forgetAccounts(): Promise<void> {
  for (const carId of linked()) await forgetAccount(carId);
  await SecureStore.deleteItemAsync(OLD_BMW);
}

async function ask(carId: number): Promise<CarData> {
  const started = era;
  const stillLinked = () => {
    if (started !== era) throw new LinkError(t('Bağlantı kaldırıldı.'));
  };
  const account = await readAccount(carId);
  if (!account) throw new LinkError(t('Bu araca bağlı hesap yok.'));
  let data: CarData;
  if (account.api === 'pleos') data = await pleosData(account, account.vin);
  else if (account.api === 'skoda') data = await skodaData(account.apiKey, account.vin);
  else if (account.api === 'bmw') {
    const tokens = await bmw.refresh(account.clientId, account.refresh);
    stillLinked();
    await saveAccount(carId, { ...account, refresh: tokens.refresh });
    data = await bmw.carData(tokens.access, account.vin, account.containerId);
  } else {
    const tokens = await refreshVolvo(account, account.refresh);
    stillLinked();
    await saveAccount(carId, { ...account, refresh: tokens.refresh });
    data = await volvoData(account.apiKey, tokens.access, account.vin);
  }
  stillLinked();
  // The driver may have switched cars while the maker answered.
  if (fleet().active !== carId) throw new LinkError(t('Aktif araç değişti.'));
  return data;
}

const asking = new Map<number, Promise<CarData>>();

/** A second call while one runs gets the same answer: a refresh token may work only once. */
export function readAccountData(carId: number): Promise<CarData> {
  let running = asking.get(carId);
  if (!running) {
    running = ask(carId).finally(() => asking.delete(carId));
    asking.set(carId, running);
  }
  return running;
}
