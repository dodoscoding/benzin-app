import { type ReactNode, useEffect, useState } from 'react';
import { Linking, Pressable, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { fleet } from '../db/fleet';
import { locale, t, type Text as Words } from '../i18n';
import { lastRead } from '../liveFuel/store';
import { openPage } from '../popup/links';
import { accountLinked, carRead, notSaved } from '../popup/results';
import { useRetry } from '../popup/useRetry';
import { useColors } from '../screens/colors';
import { forgetAccount, readAccount, readAccountData, saveAccount, type Account } from './accounts';
import * as bmw from './bmw';
import type { Api } from './brands';
import { finishFordLogin, FORD_REDIRECT, fordCar, fordLoginUrl, type FordTokens } from './ford';
import { LinkError, loginCode } from './http';
import { finishJlr, startJlr, type JlrTokens } from './jlr';
import { jlrKey } from './jlrKey';
import { pleosCars, type PleosBrand } from './pleos';
import { newProof, randomText, type Proof } from './proof';
import { takeCarData } from './read';
import { skodaData } from './skoda';
import {
  finishVolvoLogin,
  VOLVO_REDIRECT,
  volvoCars,
  volvoLoginUrl,
  type VolvoTokens,
} from './volvo';

export type AccountApi = Exclude<Api, 'none'>;

/** How an owner gets the keys. `page` is where. */
const HELP: Record<AccountApi, (maker: string) => { page?: string; text: string }> = {
  bmw: (maker) => ({
    text: t(
      '{maker} hesabına internetten gir, CarData bölümünde bir Client ID oluştur ve CarData API iznini aç. Aracın ana kullanıcısı olman gerekir.',
      { maker },
    ),
  }),
  ford: () => ({
    page: 'https://developer.ford.com',
    text: t(
      'Ford bunu AB’de oturanlara veriyor. Ücretsiz bir geliştirici hesabı aç, FordConnect Query için kişisel kullanımı ve bütün veri türlerini seç, Redirect URL olarak {address} yaz. Anahtarlar yaklaşık iki saat sonra çalışır.',
      { address: FORD_REDIRECT },
    ),
  }),
  genesis: () => ({
    page: 'https://pleos.ai',
    text: t(
      'Pleos Playground’a üye ol, Workspace › My Vehicle Data API altında Genesis’i seç, Genesis hesabınla gir ve verilen anahtarları buraya yaz.',
    ),
  }),
  hyundai: () => ({
    page: 'https://pleos.ai',
    text: t(
      'Pleos Playground’a üye ol, Workspace › My Vehicle Data API altında Hyundai’yi seç, Bluelink hesabınla gir ve verilen anahtarları buraya yaz.',
    ),
  }),
  jlr: (maker) => ({
    page: 'https://data.jlr.com',
    text: t(
      '{maker} hesabınla gir ve “device-based” türünde bir erişim oluştur. Aracını ve bütün veri türlerini seç, sertifikayı yapıştır, verilen Client ID’yi buraya yaz.',
      { maker },
    ),
  }),
  kia: () => ({
    page: 'https://pleos.ai',
    text: t(
      'Pleos Playground’a üye ol, Workspace › My Vehicle Data API altında Kia’yı seç, Kia Connect hesabınla gir ve verilen anahtarları buraya yaz.',
    ),
  }),
  skoda: () => ({
    page: 'https://go.skoda.eu/api-keys',
    text: t(
      'MyŠkoda uygulamasında kişisel bir API anahtarı oluştur. Şasi numarası ruhsatta yazar.',
    ),
  }),
  volvo: () => ({
    page: 'https://developer.volvocars.com',
    text: t(
      'Volvo ID’nle gir, bir uygulama oluştur ve Publish’e bas. Bütün izinleri seç, Redirect URI olarak {address} yaz.',
      { address: VOLVO_REDIRECT },
    ),
  }),
};

const BOTH = 'Yakıt ve dört lastiğin basıncı, uygulamayı açtığında kendiliğinden gelir.';
const FUEL = 'Yakıt, uygulamayı açtığında kendiliğinden gelir. Lastik basıncını bu marka vermiyor.';
export const GIVES: Record<AccountApi, Words> = {
  bmw: BOTH,
  ford: BOTH,
  genesis: BOTH,
  hyundai: BOTH,
  jlr: BOTH,
  kia: BOTH,
  skoda: FUEL,
  volvo: FUEL,
};

/** The makers take a code only once, so once there are tokens a later step goes on from them. */
type Login = { proof: Proof; state: string; tokens?: VolvoTokens | FordTokens };
/** A code that the owner approves on the maker's page. */
type CodeLogin = { clientId: string; proof: Proof; tokens?: bmw.Tokens | JlrTokens } & Awaited<
  ReturnType<typeof bmw.startLogin>
>;
type Found = { id: string; name: string; account: Account };

const chassis = (vin: string) => t('şasi …{vin}', { vin: vin.slice(-6) });

/**
 * One maker's page for a car: its keys, or the account once linked. `any` also shows an account
 * that was linked as another maker.
 */
export function AccountSection({
  api,
  maker,
  carId,
  any,
}: {
  api: AccountApi;
  maker: string;
  carId: number;
  any: boolean;
}) {
  const c = useColors();
  const isActive = fleet().active === carId;
  const [account, setAccount] = useState<Account | null>(null);
  const [apiKey, setApiKey] = useState('');
  const [clientId, setClientId] = useState('');
  const [secret, setSecret] = useState('');
  const [vin, setVin] = useState('');
  const [address, setAddress] = useState('');
  const [login, setLogin] = useState<Login>();
  const [found, setFound] = useState<Found[]>();
  const [codeLogin, setCodeLogin] = useState<CodeLogin>();
  const [help, showHelp] = useState(false);
  const [busy, setBusy] = useState(false);
  const [status, say] = useState('');
  const auto = lastRead('account');
  const text = { color: c.muted, fontSize: 15, lineHeight: 21 };

  useEffect(() => {
    readAccount(carId).then(setAccount, () => say(t('Kayıtlı bağlantı okunamadı.')));
  }, [carId]);

  const retrying = useRetry();
  const run = (work: () => Promise<void>) => {
    setBusy(true);
    say(t('Bekle…'));
    work()
      .catch((error) =>
        say(error instanceof LinkError ? error.message : t('Bağlantı kurulamadı. Tekrar dene.')),
      )
      .finally(() => setBusy(false));
  };

  const readNow = () =>
    run(async () =>
      say(carRead(takeCarData(await readAccountData(carId), carId), retrying.button())),
    );
  useEffect(() => retrying.keep(() => (account ? readNow() : false)));

  const keys = { apiKey: apiKey.trim(), clientId: clientId.trim(), secret: secret.trim() };
  const checkKeys = () => {
    if (!keys.clientId || (api !== 'jlr' && !keys.secret) || (api === 'volvo' && !keys.apiKey))
      throw new LinkError(t('Bütün alanları doldur.'));
  };

  const keep = async (next: Account) => {
    const linked = { ...next, maker };
    await saveAccount(carId, linked);
    setAccount(linked);
    setFound(undefined);
    setLogin(undefined);
    setCodeLogin(undefined);
    for (const clear of [setApiKey, setClientId, setSecret, setVin, setAddress]) clear('');
    accountLinked();
    if (fleet().active !== carId) return say('');
    const reading = takeCarData(await readAccountData(carId), carId);
    // The popup says that the account is linked, so what came with it stays beside the button.
    say(reading.failed ? '' : reading.note);
    if (reading.failed) notSaved(retrying.button(), t('Araçtan okunan değer kaydedilmedi.'));
  };

  const choose = async (cars: Found[]) => {
    if (cars.length === 0) throw new LinkError(t('Bu hesapta araç bulunamadı.'));
    if (cars.length === 1) return keep(cars[0]!.account);
    setFound(cars);
    say(t('Hangi araç?'));
  };

  const startBmw = async () => {
    if (!bmw.isClientId(keys.clientId)) throw new LinkError(t('Client ID biçimini kontrol et.'));
    const proof = await newProof();
    setCodeLogin({
      clientId: keys.clientId,
      proof,
      ...(await bmw.startLogin(keys.clientId, proof)),
    });
    say('');
  };

  const finishBmw = async () => {
    const { clientId: id, deviceCode, proof } = codeLogin!;
    const tokens = codeLogin!.tokens ?? (await bmw.finishLogin(id, deviceCode, proof));
    setCodeLogin({ ...codeLogin!, tokens });
    const vins = await bmw.ownCars(tokens.access);
    if (vins.length === 0) throw new LinkError(t('Bu hesapta ana kullanıcısı olduğun araç yok.'));
    const containerId = await bmw.createContainer(tokens.access);
    await choose(
      vins.map((number) => ({
        id: number,
        name: chassis(number),
        account: { api: 'bmw', clientId: id, refresh: tokens.refresh, containerId, vin: number },
      })),
    );
  };

  const shareCertificate = async () => {
    const { certificate } = await jlrKey();
    say('');
    await Share.share({ message: certificate });
  };

  const beginJlr = async () => {
    checkKeys();
    const proof = await newProof();
    setCodeLogin({
      clientId: keys.clientId,
      proof,
      ...(await startJlr(keys.clientId, proof)),
    });
    say('');
  };

  const endJlr = async () => {
    const { clientId: id, deviceCode, proof } = codeLogin!;
    const tokens =
      (codeLogin!.tokens as JlrTokens | undefined) ?? (await finishJlr(id, deviceCode, proof));
    setCodeLogin({ ...codeLogin!, tokens });
    await choose(
      tokens.vins.map((number) => ({
        id: number,
        name: chassis(number),
        account: { api: 'jlr', clientId: id, refresh: tokens.refresh, vin: number },
      })),
    );
  };

  const linkPleos = (brand: PleosBrand) => async () => {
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
      (await finishVolvoLogin(keys, loginCode(address, login!.state), login!.proof));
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

  const startFord = async () => {
    checkKeys();
    const next = { proof: await newProof(), state: randomText().slice(0, 16) };
    setLogin(next);
    await Linking.openURL(fordLoginUrl(keys.clientId, next.state));
    say('');
  };

  const finishFord = async () => {
    const tokens = login!.tokens ?? (await finishFordLogin(keys, loginCode(address, login!.state)));
    setLogin({ ...login!, tokens });
    const cars = await fordCar(tokens.access);
    const { clientId: id, secret: own } = keys;
    await choose(
      cars.map(({ vin, name }) => ({
        id: vin,
        name: `${name} ${chassis(vin)}`.trim(),
        account: { api: 'ford', clientId: id, secret: own, refresh: tokens.refresh, vin },
      })),
    );
  };

  const link = {
    bmw: startBmw,
    ford: startFord,
    genesis: linkPleos('genesis'),
    jlr: beginJlr,
    hyundai: linkPleos('hyundai'),
    kia: linkPleos('kia'),
    skoda: linkSkoda,
    volvo: startVolvo,
  }[api];

  const action = (key: string, label: string, onPress: () => void) => (
    <Pressable
      key={key}
      accessibilityRole="button"
      accessibilityState={{ disabled: busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48,
        justifyContent: 'center',
        opacity: pressed || busy ? 0.55 : 1,
      })}
    >
      <Text style={{ fontWeight: '600', fontSize: 16, color: c.accent }}>{label}</Text>
    </Pressable>
  );
  const field = (label: string, value: string, set: (text: string) => void) => (
    <TextInput
      accessibilityLabel={label}
      placeholder={label}
      placeholderTextColor={c.muted}
      value={value}
      onChangeText={set}
      autoCapitalize="none"
      autoCorrect={false}
      secureTextEntry
      style={{
        color: c.text,
        borderColor: c.line,
        borderWidth: 1,
        borderRadius: 10,
        padding: 12,
      }}
    />
  );

  const { page, text: how } = HELP[api](maker);
  const mine =
    account &&
    (any ||
      ((account.api === 'pleos' ? account.brand === api : account.api === api) &&
        (account.maker ?? maker) === maker));

  let content: ReactNode;
  if (mine)
    content = (
      <>
        <Text style={text}>
          {chassis(account.vin)}
          {'\n'}
          {isActive
            ? t('Uygulama açıldığında veriler kendiliğinden alınır, en çok yarım saatte bir.')
            : t('Veriler, bu araç aktif olduğunda alınır.')}
        </Text>
        {auto?.carId === carId && (
          <Text style={text}>
            {t('Son otomatik okuma ({when}): {result}', {
              when: new Date(auto.time).toLocaleString(locale()),
              result: auto.text,
            })}
          </Text>
        )}
        {isActive && action('read', t('Şimdi al'), readNow)}
        {action('unlink', t('Bağlantıyı kaldır'), () =>
          run(async () => {
            await forgetAccount(carId);
            setAccount(null);
            say(t('Anahtarlar telefondan silindi. Üreticinin sitesinden de kaldırabilirsin.'));
          }),
        )}
      </>
    );
  else if (found)
    content = found.map((car) => action(car.id, car.name, () => run(() => keep(car.account))));
  else if (codeLogin)
    content = (
      <>
        <Text style={text}>
          {t('Açılan sayfada bu kodu onayla: {code}', { code: codeLogin.code })}
        </Text>
        {action('open', t('Onay sayfasını aç'), () => openPage(codeLogin.url))}
        {action('approved', t('Onayladım'), () => run(api === 'jlr' ? endJlr : finishBmw))}
        {action('cancel', t('Vazgeç'), () => setCodeLogin(undefined))}
      </>
    );
  else if (login)
    content = (
      <>
        <Text style={text}>
          {t(
            '{maker} sayfasında girişi tamamla. Sonunda açılmayan bir sayfa görürsün, bu normaldir. Adres çubuğundaki adresin tamamını kopyalayıp buraya yapıştır.',
            { maker },
          )}
        </Text>
        {field(t('Adres (https://localhost/…)'), address, setAddress)}
        {action('finish', t('Bağla'), () => run(api === 'ford' ? finishFord : finishVolvo))}
        {action('cancel', t('Vazgeç'), () => setLogin(undefined))}
      </>
    );
  else
    content = (
      <>
        <Text style={[text, { marginBottom: 6 }]}>{t(GIVES[api])}</Text>
        {api === 'jlr' &&
          action('certificate', t('Sertifikayı kopyala'), () => run(shareCertificate))}
        {(api === 'volvo' || api === 'skoda') &&
          field(api === 'volvo' ? t('VCC API anahtarı') : t('API anahtarı'), apiKey, setApiKey)}
        {api === 'skoda' && field(t('Şasi numarası (VIN)'), vin, setVin)}
        {api !== 'skoda' && field(`${maker} Client ID`, clientId, setClientId)}
        {api !== 'skoda' &&
          api !== 'bmw' &&
          api !== 'jlr' &&
          field(`${maker} Client Secret`, secret, setSecret)}
        {action('link', t('{maker} hesabını bağla', { maker }), () => run(link))}
        <View style={{ borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line }}>
          {action('help', t('Bu bilgiler nasıl alınır?'), () => showHelp(!help))}
          {help && <Text style={text}>{how}</Text>}
          {help && page && action('page', t('Sayfayı aç'), () => openPage(page))}
        </View>
      </>
    );

  return (
    <View style={{ backgroundColor: c.panel, borderRadius: 18, padding: 16, gap: 6 }}>
      <Text style={{ color: c.text, fontSize: 18, fontWeight: '600' }}>
        {mine ? t('{maker} hesabın bağlı', { maker }) : t('{maker} hesabını bağla', { maker })}
      </Text>
      {content}
      {!!status && (
        <Text accessibilityRole="alert" style={{ color: c.amber }}>
          {status}
        </Text>
      )}
    </View>
  );
}
