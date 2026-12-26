import {
  CryptoDigestAlgorithm,
  CryptoEncoding,
  digestStringAsync,
  getRandomBytes,
} from 'expo-crypto';
import { useEffect, useState } from 'react';
import { Linking, Pressable, Text, TextInput, View } from 'react-native';
import { fleet } from '../db/fleet';
import { readHistory } from '../db/history';
import { lastRead } from '../liveFuel/store';
import { useColors } from '../screens/colors';
import * as bmw from './bmw';
import { BRANDS } from './brands';
import { garageBrands } from './garageBrands';
import { LinkError } from './http';
import { readBmwCar, saveCarData, saveCarFuel } from './read';
import { CAR_ACCOUNTS } from './reading';
import { forgetLink, readLink, saveLink, type BmwLink } from './stored';
import { volvoFuel } from './volvo';
import { locale, t } from '../i18n';

export { CAR_ACCOUNTS };

const base64url = (text: string) => text.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function newProof(): Promise<bmw.Proof> {
  const verifier = Array.from(getRandomBytes(32), (b) => b.toString(16).padStart(2, '0')).join('');
  const hash = await digestStringAsync(CryptoDigestAlgorithm.SHA256, verifier, {
    encoding: CryptoEncoding.BASE64,
  });
  return { verifier, challenge: base64url(hash) };
}

type Login = {
  clientId: string;
  deviceCode: string;
  code: string;
  url: string;
  proof: bmw.Proof;
  /** Once approved. BMW takes the code only once, so a later step that failed goes on from here. */
  tokens?: bmw.Tokens;
};

/**
 * The account fields for the makers of the cars in the garage. With `all`, every maker's, for the
 * developer.
 */
export function CarLinkCard({ all = false }: { all?: boolean }) {
  const c = useColors();
  const [link, setLink] = useState<BmwLink | null>(null);
  const [login, setLogin] = useState<Login>();
  const [choice, setChoice] = useState<{
    vins: string[];
    tokens: bmw.Tokens;
    carId: number;
  }>();
  const [clientId, setClientId] = useState('');
  const [volvoKey, setVolvoKey] = useState('');
  const [volvoToken, setVolvoToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const car = readHistory()?.car;
  const auto = lastRead('bmw');

  useEffect(() => {
    readLink().then(setLink, () => setStatus(t('Kayıtlı bağlantı okunamadı.')));
  }, []);

  const run = (work: () => Promise<void>) => {
    setBusy(true);
    setStatus(t('Bekle…'));
    work()
      .catch((error) =>
        setStatus(
          error instanceof LinkError ? error.message : t('Bağlantı kurulamadı. Tekrar dene.'),
        ),
      )
      .finally(() => setBusy(false));
  };

  const start = () =>
    run(async () => {
      const id = clientId.trim();
      if (!bmw.isClientId(id)) throw new LinkError(t('Client ID biçimini kontrol et.'));
      const proof = await newProof();
      setLogin({ clientId: id, proof, ...(await bmw.startLogin(id, proof)) });
      setStatus('');
    });

  const keep = async (id: string, vin: string, tokens: bmw.Tokens, carId: number) => {
    const next = {
      clientId: id,
      refresh: tokens.refresh,
      vin,
      containerId: await bmw.createContainer(tokens.access),
      keys: 2 as const,
      carId,
    };
    // The driver may have switched cars while BMW answered.
    if (fleet().active !== carId) throw new LinkError(t('Aktif araç değişti.'));
    await saveLink(next);
    setLink(next);
    setLogin(undefined);
    setChoice(undefined);
    setStatus(t('Hesap bağlandı.'));
  };

  const approved = () =>
    run(async () => {
      const carId = fleet().active;
      const { clientId: id, deviceCode, proof } = login!;
      const tokens = login!.tokens ?? (await bmw.finishLogin(id, deviceCode, proof));
      setLogin({ ...login!, tokens });
      const vins = await bmw.ownCars(tokens.access);
      if (vins.length === 0) throw new LinkError(t('Bu hesapta ana kullanıcısı olduğun araç yok.'));
      if (vins.length === 1) return keep(id, vins[0]!, tokens, carId);
      setChoice({ vins, tokens, carId });
      setStatus(t('Hangi araç?'));
    });

  const readBmw = () =>
    run(async () => {
      const data = await readBmwCar();
      setStatus(saveCarData(data, link!.carId));
    });

  const unlink = () =>
    run(async () => {
      await forgetLink();
      setLink(null);
      setStatus(t('Bağlantı telefondan silindi. BMW sitesinden de iznini kaldırabilirsin.'));
    });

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
  const card = {
    backgroundColor: c.panel,
    padding: 16,
    borderRadius: 18,
    gap: 6,
  };
  const title = { color: c.text, fontSize: 18, fontWeight: '600' as const };
  const detail = { color: c.muted, fontSize: 15, lineHeight: 21 };

  if (!CAR_ACCOUNTS || !car) return null;
  const garage = garageBrands();
  const activeApi = garage.find((other) => other.id === fleet().active)?.brand?.api;
  const has = (api: string) => all || garage.some((other) => other.brand?.api === api);
  const heading = { color: c.text, fontWeight: '600' as const };
  /** A car is linked or read only while it is the active one, which gets the values. */
  const usable = (api: string) => all || activeApi === api;
  const others = all
    ? BRANDS.filter((brand) => brand.api === 'none').map((brand) => ({
        key: brand.name,
        title: brand.name,
        note: brand.note && t(brand.note),
      }))
    : garage
        .filter((other) => !other.brand || other.brand.api === 'none')
        .map((other) => ({
          key: String(other.id),
          title: other.name,
          note: t(
            other.brand?.note ??
              'Markası anlaşılamadı. Araç bilgilerinde adına markasını yaz (ör. BMW 320i).',
          ),
        }));

  return (
    <View style={card}>
      <Text style={title}>
        {all ? t('Tüm markalar (geliştirici)') : t('Araç hesabı (isteğe bağlı)')}
      </Text>
      <Text style={detail}>
        {all
          ? t('Değerler aktif araca ({car}) kaydedilir.', { car: car.name })
          : t(
              'Yalnızca garajındaki araçların markaları görünür. Bilgiler telefonundan doğrudan üreticiye gider.',
            )}
      </Text>

      {(has('bmw') || link) && (
        <>
          <Text style={heading}>BMW / MINI</Text>
          {link ? (
            <>
              {link.carId === fleet().active ? (
                <>
                  <Text style={detail}>
                    {t(
                      'Uygulama açıldığında yakıt ve lastik basınçları kendiliğinden alınır, en çok yarım saatte bir.',
                    )}
                  </Text>
                  {auto?.carId === link.carId && (
                    <Text style={detail}>
                      {t('Son otomatik okuma ({when}): {result}', {
                        when: new Date(auto.time).toLocaleString(locale()),
                        result: auto.text,
                      })}
                    </Text>
                  )}
                  {action('read', t('Şimdi al'), readBmw)}
                </>
              ) : (
                <Text style={detail}>{t('BMW hesabı garajdaki başka bir araca bağlı.')}</Text>
              )}
              {action('unlink', t('Bağlantıyı kaldır'), unlink)}
            </>
          ) : !usable('bmw') ? (
            <Text style={detail}>{t('Bağlamak için önce BMW aracını aktif araç yap.')}</Text>
          ) : choice ? (
            choice.vins.map((vin) =>
              action(vin, t('Şasi …{vin}', { vin: vin.slice(-6) }), () =>
                run(() => keep(login!.clientId, vin, choice.tokens, choice.carId)),
              ),
            )
          ) : login ? (
            <>
              <Text style={detail}>
                {t('BMW sayfasında bu kodu onayla: {code}', { code: login.code })}
              </Text>
              {action('open', t('BMW sayfasını aç'), () => void Linking.openURL(login.url))}
              {action('approved', t('Onayladım'), approved)}
              {action('cancel', t('Vazgeç'), () => setLogin(undefined))}
            </>
          ) : (
            <>
              {field('BMW CarData Client ID', clientId, setClientId)}
              {action('start', t('BMW hesabını bağla'), start)}
            </>
          )}
        </>
      )}

      {has('volvo') && (
        <>
          <Text style={heading}>{t('Volvo (geliştirici testi)')}</Text>
          {usable('volvo') ? (
            <>
              {field(t('VCC API anahtarı'), volvoKey, setVolvoKey)}
              {field('Test access token', volvoToken, setVolvoToken)}
              {action('volvo', t('Yakıtı Volvo’dan al'), () =>
                run(async () => {
                  const id = fleet().active;
                  const value = await volvoFuel(volvoKey.trim(), volvoToken.trim());
                  if (fleet().active !== id) throw new LinkError(t('Aktif araç değişti.'));
                  setStatus(saveCarFuel(value));
                }),
              )}
            </>
          ) : (
            <Text style={detail}>{t('Okumak için önce Volvo aracını aktif araç yap.')}</Text>
          )}
        </>
      )}

      {others.map((other) => (
        <View key={other.key} style={{ gap: 2 }}>
          <Text style={heading}>{other.title}</Text>
          <Text style={detail}>{other.note}</Text>
        </View>
      ))}
      {!!status && (
        <Text accessibilityRole="alert" style={{ color: c.amber }}>
          {status}
        </Text>
      )}
    </View>
  );
}
