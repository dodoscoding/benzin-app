import {
  CryptoDigestAlgorithm,
  CryptoEncoding,
  digestStringAsync,
  getRandomBytes,
} from 'expo-crypto';
import { useEffect, useState } from 'react';
import { Linking, Pressable, Text, TextInput, View } from 'react-native';
import { fleet } from '../db/fleet';
import { levelReadings, readHistory } from '../db/history';
import { useColors } from '../screens/colors';
import { number } from '../screens/trips';
import * as bmw from './bmw';
import { LinkError, type CarFuel } from './http';
import { levelFrom } from './reading';
import { forgetLink, readLink, saveLink, type BmwLink } from './stored';
import { volvoFuel } from './volvo';
import { locale, t } from '../i18n';

/**
 * Personal use with the driver's own keys. Set to false before an App Store release unless BMW and
 * Volvo have allowed this use in writing (docs/car-accounts.md).
 */
export const CAR_ACCOUNTS = true;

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

/** Saves the car's value for the active car and says what happened. */
function save(value: CarFuel): string {
  const history = readHistory();
  if (!history) return t('Kaydedilemedi.');
  const reading = levelFrom(value, history.car.tankLitres, history.levelReadings, Date.now());
  const when = new Date(value.time).toLocaleString(locale());
  if (!reading) return t('Yeni veri yok. Aracın son bildirimi: {when}.', { when });
  if (levelReadings.add(reading)) return t('Kaydedilemedi.');
  return t('{litres} L kaydedildi. Aracın bildirim zamanı: {when}.', {
    litres: number(value.litres, 1),
    when,
  });
}

export function CarLinkCard() {
  const c = useColors();
  const [link, setLink] = useState<BmwLink | null>(null);
  const [login, setLogin] = useState<Login>();
  const [choice, setChoice] = useState<{ vins: string[]; tokens: bmw.Tokens; carId: number }>();
  const [clientId, setClientId] = useState('');
  const [volvoKey, setVolvoKey] = useState('');
  const [volvoToken, setVolvoToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const car = readHistory()?.car;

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
      const tokens = await bmw.refresh(link!.clientId, link!.refresh);
      const next = { ...link!, refresh: tokens.refresh };
      await saveLink(next);
      setLink(next);
      const value = await bmw.fuel(tokens.access, next.vin, next.containerId);
      // The driver may have switched cars while BMW answered.
      if (fleet().active !== next.carId) throw new LinkError(t('Aktif araç değişti.'));
      setStatus(save(value));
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
      style={{ color: c.text, borderColor: c.line, borderWidth: 1, borderRadius: 10, padding: 12 }}
    />
  );
  const card = { backgroundColor: c.panel, padding: 16, borderRadius: 18, gap: 6 };
  const title = { color: c.text, fontSize: 18, fontWeight: '600' as const };
  const detail = { color: c.muted, fontSize: 15, lineHeight: 21 };

  if (!CAR_ACCOUNTS || !car) return null;
  return (
    <View style={card}>
      <Text style={title}>{t('Araç hesabı (isteğe bağlı)')}</Text>
      <Text style={detail}>
        {t(
          '{car} aracının bildirdiği yakıtı BMW veya Volvo’dan al. Bilgiler telefonundan doğrudan üreticiye gider.',
          { car: car.name },
        )}
      </Text>

      <Text style={{ color: c.text, fontWeight: '600' }}>BMW</Text>
      {link ? (
        <>
          {link.carId === fleet().active ? (
            action('read', t('Yakıtı BMW’den al'), readBmw)
          ) : (
            <Text style={detail}>{t('BMW hesabı garajdaki başka bir araca bağlı.')}</Text>
          )}
          {action('unlink', t('Bağlantıyı kaldır'), unlink)}
        </>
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

      <Text style={{ color: c.text, fontWeight: '600' }}>{t('Volvo (geliştirici testi)')}</Text>
      {field(t('VCC API anahtarı'), volvoKey, setVolvoKey)}
      {field('Test access token', volvoToken, setVolvoToken)}
      {action('volvo', t('Yakıtı Volvo’dan al'), () =>
        run(async () => {
          const id = fleet().active;
          const value = await volvoFuel(volvoKey.trim(), volvoToken.trim());
          if (fleet().active !== id) throw new LinkError(t('Aktif araç değişti.'));
          setStatus(save(value));
        }),
      )}
      {!!status && (
        <Text accessibilityRole="alert" style={{ color: c.amber }}>
          {status}
        </Text>
      )}
    </View>
  );
}
