import { locale, t } from '../i18n';
import { type ReactNode, useEffect, useState } from 'react';
import { Linking, Text } from 'react-native';
import { fleet } from '../db/fleet';
import { lastRead } from '../liveFuel/store';
import { useColors } from '../screens/colors';
import { forgetAccount, readAccount, readAccountData, saveAccount, type Account } from './accounts';
import { LinkError } from './http';
import { pleosCars } from './pleos';
import { newProof, randomText, type Proof } from './proof';
import { saveCarData } from './read';
import { smartcarCars } from './smartcar';
import { skodaData } from './skoda';
import {
  finishVolvoLogin,
  VOLVO_REDIRECT,
  volvoCars,
  volvoCode,
  volvoLoginUrl,
  type VolvoTokens,
} from './volvo';

export type AccountApi = 'hyundai' | 'kia' | 'skoda' | 'smartcar' | 'volvo';

const HELP: Record<AccountApi, { page: string; text: () => string }> = {
  hyundai: {
    page: 'https://pleos.ai',
    text: () =>
      t(
        'Pleos Playground’a üye ol, Workspace › My Vehicle Data API altında Hyundai’yi seç, Bluelink hesabınla gir ve verilen anahtarları buraya yaz. Yakıt ve lastik basıncı gelir.',
      ),
  },
  kia: {
    page: 'https://pleos.ai',
    text: () =>
      t(
        'Pleos Playground’a üye ol, Workspace › My Vehicle Data API altında Kia’yı seç, Kia Connect hesabınla gir ve verilen anahtarları buraya yaz. Yakıt ve lastik basıncı gelir.',
      ),
  },
  skoda: {
    page: 'https://go.skoda.eu/api-keys',
    text: () =>
      t(
        'MyŠkoda uygulamasında kişisel bir API anahtarı oluştur, anahtarı ve aracın şasi numarasını buraya yaz. Yakıt gelir, lastik basıncı gelmez.',
      ),
  },
  smartcar: {
    page: 'https://dashboard.smartcar.com',
    text: () =>
      t(
        'Deneme: ücretsiz planla bir araç bağlanır. Smartcar’da uygulama oluştur, yakıt ve lastik verilerini seç, Vehicle Access sayfasındaki bağlantıyla aracını bağla. Sonra Client ID ve Client Secret’ı buraya yaz. Bilgiler Smartcar üzerinden gelir.',
      ),
  },
  volvo: {
    page: 'https://developer.volvocars.com',
    text: () =>
      t(
        'Volvo ID’nle gir, bir uygulama oluştur ve Publish’e bas. Bütün izinleri seç, Redirect URI olarak {redirect} yaz. Volvo yakıtı verir, lastik basıncını vermez.',
        { redirect: VOLVO_REDIRECT },
      ),
  },
};

type Login = { proof: Proof; state: string; tokens?: VolvoTokens };
type Found = { id: string; name: string; account: Account };

const chassis = (vin: string) => t('Şasi …{vin}', { vin: vin.slice(-6) });

/** One maker's fields for the active car: its keys, or the account once linked. */
export function AccountSection({
  api,
  busy,
  run,
  say,
  action,
  field,
}: {
  api: AccountApi;
  busy: boolean;
  run: (work: () => Promise<void>) => void;
  say: (status: string) => void;
  action: (key: string, label: string, onPress: () => void) => ReactNode;
  field: (label: string, value: string, set: (text: string) => void) => ReactNode;
}) {
  const c = useColors();
  const carId = fleet().active;
  const [account, setAccount] = useState<Account | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [clientId, setClientId] = useState('');
  const [secret, setSecret] = useState('');
  const [vin, setVin] = useState('');
  const [address, setAddress] = useState('');
  const [login, setLogin] = useState<Login>();
  const [found, setFound] = useState<Found[]>();
  const auto = lastRead('account');
  const text = { color: c.muted, fontSize: 15, lineHeight: 21 };

  useEffect(() => {
    readAccount(carId).then(setAccount, () => say(t('Kayıtlı bağlantı okunamadı.')));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once for each car, `say` is new every time
  }, [carId]);

  const keys = { apiKey: apiKey.trim(), clientId: clientId.trim(), secret: secret.trim() };
  const checkKeys = () => {
    if (!keys.clientId || !keys.secret || (api === 'volvo' && !keys.apiKey))
      throw new LinkError(t('Bütün alanları doldur.'));
  };

  const keep = async (next: Account) => {
    // The driver may have switched cars while the maker answered.
    if (fleet().active !== carId) throw new LinkError(t('Aktif araç değişti.'));
    await saveAccount(carId, next);
    setAccount(next);
    setFound(undefined);
    setLogin(undefined);
    for (const clear of [setApiKey, setClientId, setSecret, setVin, setAddress]) clear('');
    say(t('Hesap bağlandı.'));
    say(saveCarData(await readAccountData(carId), carId));
  };

  const choose = async (cars: Found[]) => {
    if (cars.length === 0) throw new LinkError(t('Bu hesapta araç bulunamadı.'));
    if (cars.length === 1) return keep(cars[0]!.account);
    setFound(cars);
    say(t('Hangi araç?'));
  };

  const linkPleos = (brand: 'hyundai' | 'kia') => async () => {
    checkKeys();
    const mine = { brand, clientId: keys.clientId, secret: keys.secret };
    const cars = await pleosCars(mine);
    await choose(
      cars.map(({ vin, name }) => ({
        id: vin,
        name: `${name} ${chassis(vin)}`.trim(),
        account: { api: 'pleos', ...mine, vin },
      })),
    );
  };

  const linkSmartcar = async () => {
    checkKeys();
    const mine = { clientId: keys.clientId, secret: keys.secret };
    const cars = await smartcarCars(mine);
    if (cars.length === 0)
      throw new LinkError(
        t('Smartcar’da bağlı araç yok. Önce Vehicle Access sayfasından aracını bağla.'),
      );
    await choose(
      cars.map((car) => ({
        id: car.vehicle,
        name: car.name || t('Araç'),
        account: { api: 'smartcar', ...mine, ...car },
      })),
    );
  };

  const linkSkoda = async () => {
    const number = vin.replace(/\s/g, '').toUpperCase();
    if (!keys.apiKey) throw new LinkError(t('Bütün alanları doldur.'));
    if (!/^[A-HJ-NPR-Z0-9]{17}$/.test(number))
      throw new LinkError(t('Şasi numarası 17 karakter olmalı. Ruhsatta yazar.'));
    // Only a key that works is kept.
    await skodaData(keys.apiKey, number);
    await keep({ api: 'skoda', apiKey: keys.apiKey, vin: number });
  };

  const startVolvo = async () => {
    checkKeys();
    const next = { proof: await newProof(), state: randomText() };
    setLogin(next);
    await Linking.openURL(volvoLoginUrl(keys.clientId, next.state, next.proof));
    say('');
  };

  const finishVolvo = async () => {
    // Volvo takes the code only once, so a later step that failed goes on from the tokens.
    const tokens =
      login!.tokens ??
      (await finishVolvoLogin(keys, volvoCode(address, login!.state), login!.proof));
    setLogin({ ...login!, tokens });
    const vins = await volvoCars(keys.apiKey, tokens.access);
    await choose(
      vins.map((vin) => ({
        id: vin,
        name: chassis(vin),
        account: { api: 'volvo', ...keys, refresh: tokens.refresh, vin },
      })),
    );
  };

  const mine = account && (account.api === 'pleos' ? account.brand === api : account.api === api);
  if (mine)
    return (
      <>
        <Text style={text}>
          {t(
            'Hesap bağlı ({car}). Uygulama açıldığında veriler kendiliğinden alınır, en çok yarım saatte bir.',
            { car: account.api === 'smartcar' ? account.name || 'Smartcar' : chassis(account.vin) },
          )}
        </Text>
        {auto?.carId === carId && (
          <Text style={text}>
            {t('Son otomatik okuma ({when}): {result}', {
              when: new Date(auto.time).toLocaleString(locale()),
              result: auto.text,
            })}
          </Text>
        )}
        {action('read', t('Şimdi al'), () =>
          run(async () => say(saveCarData(await readAccountData(carId), carId))),
        )}
        {action('unlink', t('Bağlantıyı kaldır'), () =>
          run(async () => {
            await forgetAccount(carId);
            setAccount(null);
            say(t('Anahtarlar telefondan silindi. Üreticinin sitesinden de kaldırabilirsin.'));
          }),
        )}
      </>
    );
  if (found)
    return found.map((car) => action(car.id, car.name, () => run(() => keep(car.account))));
  if (login)
    return (
      <>
        <Text style={text}>
          {t(
            'Volvo sayfasında girişi tamamla. Sonunda açılmayan bir sayfa görürsün, bu normaldir. Adres çubuğundaki adresin tamamını kopyalayıp buraya yapıştır.',
          )}
        </Text>
        {field(t('Adres (https://localhost/…)'), address, setAddress)}
        {action('finish', t('Bağla'), () => run(finishVolvo))}
        {action('cancel', t('Vazgeç'), () => setLogin(undefined))}
      </>
    );
  return (
    <>
      <Text style={text}>{HELP[api].text()}</Text>
      {action('page', t('Anahtar alma sayfasını aç'), () => void Linking.openURL(HELP[api].page))}
      {api === 'volvo' && field(t('VCC API anahtarı'), apiKey, setApiKey)}
      {api === 'skoda' ? (
        <>
          {field(t('API anahtarı'), apiKey, setApiKey)}
          {field(t('Şasi numarası (VIN)'), vin, setVin)}
        </>
      ) : (
        <>
          {field('Client ID', clientId, setClientId)}
          {field('Client Secret', secret, setSecret)}
        </>
      )}
      {action('link', busy ? t('Bekle…') : t('Hesabı bağla'), () =>
        run(
          api === 'volvo'
            ? startVolvo
            : api === 'skoda'
              ? linkSkoda
              : api === 'smartcar'
                ? linkSmartcar
                : linkPleos(api),
        ),
      )}
    </>
  );
}
