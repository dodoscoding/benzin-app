import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { obdBluetooth, type Adapter } from '../../modules/obd-bluetooth';
import { levelReadings, readHistory } from '../db/history';
import { fleet } from '../db/fleet';
import { forgetAdapter, lastRead, rememberAdapter, rememberedAdapter } from '../liveFuel/store';
import { levelSaved, notSaved } from '../popup/results';
import { useRetry } from '../popup/useRetry';
import { useColors } from '../screens/colors';
import { number } from '../screens/trips';
import { ObdError } from './elm';
import { inTurn, readAdapter } from './session';
import { locale, percentText, t, translated } from '../i18n';

const PROBLEMS = {
  noCar: 'Araçtan yanıt gelmedi. Kontağı açıp tekrar dene.',
  unsupported:
    'Bu araç depo seviyesini OBD üzerinden bildirmiyor. Uygulama tahmin etmeye devam eder.',
} as const;

const message = (error: unknown) =>
  error instanceof ObdError
    ? t(PROBLEMS[error.problem])
    : error instanceof Error
      ? translated(error.message)
      : t('Adaptöre ulaşılamadı.');

// Disconnecting an unused module would ask for the Bluetooth permission.
let used = false;

const addReading = (level: number) => levelReadings.add({ time: Date.now(), level });

/**
 * The optional link to the car. Nothing changes the estimate until the driver saves a value, which
 * is then kept as a level reading like one typed by hand.
 */
export function ObdCard() {
  const c = useColors();
  const [adapters, setAdapters] = useState<Adapter[]>([]);
  const [reading, setReading] = useState<{
    level: number;
    id: string;
    carId: number;
  }>();
  const [remembered, setRemembered] = useState(rememberedAdapter);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const car = readHistory()?.car;
  const auto = lastRead('obd');

  useEffect(
    () => () => {
      if (used)
        void obdBluetooth()
          .disconnect()
          .catch(() => {});
    },
    [],
  );

  const run = (wait: string, work: () => Promise<void>) => {
    setBusy(true);
    setStatus(wait);
    work()
      .catch((error) => setStatus(message(error)))
      .finally(() => setBusy(false));
  };

  const search = () =>
    run(t('Adaptör aranıyor…'), async () => {
      used = true;
      setReading(undefined);
      const found = await inTurn((obd) => obd.scan());
      setAdapters(found);
      setStatus(found.length ? t('Adaptörünü seç.') : t('Yakında adaptör bulunamadı.'));
    });

  const read = (adapter: Adapter) =>
    run(t('Araçtan okunuyor…'), async () => {
      const carId = fleet().active;
      const level = await readAdapter(adapter.id);
      setReading({ level, id: adapter.id, carId });
      setStatus('');
    });

  const retrying = useRetry();
  const save = () => {
    if (!reading) return false;
    // The driver may have switched cars since the reading.
    if (fleet().active !== reading.carId)
      return void notSaved(undefined, t('Aktif araç değişti. Tekrar oku.'));
    try {
      if (addReading(reading.level)) throw Error('Reading refused');
    } catch (e) {
      console.error('Level not saved', e);
      return void notSaved(retrying.button(), t('Araçtan okunan değer kaydedilmedi.'));
    }
    levelSaved();
    const next = { id: reading.id, carId: reading.carId };
    rememberAdapter(next);
    setRemembered(next);
    setReading(undefined);
    setStatus('');
  };
  useEffect(() => retrying.keep(save));

  const stop = () => {
    forgetAdapter();
    setRemembered(null);
    setStatus(t('Otomatik okuma kapatıldı.'));
  };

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

  if (!car) return null;
  return (
    <View
      style={{
        backgroundColor: c.panel,
        padding: 16,
        borderRadius: 18,
        gap: 6,
      }}
    >
      <Text style={{ color: c.text, fontSize: 18, fontWeight: '600' }}>
        {t('Araç bağlantısı (isteğe bağlı)')}
      </Text>
      <Text style={{ color: c.muted, fontSize: 15, lineHeight: 21 }}>
        {t(
          'Kablosuz (Bluetooth LE) OBD-II adaptörün varsa depo seviyesini {car} aracından okuyabilirsin. Her araç bu bilgiyi vermez. Lastik basıncı OBD-II’den okunmaz.',
          { car: car.name },
        )}
      </Text>
      {remembered?.carId === fleet().active && (
        <>
          <Text style={{ color: c.text, fontSize: 15, lineHeight: 21 }}>
            {t('Otomatik okuma açık: uygulama açılınca depo seviyesi adaptörden alınır.')}
          </Text>
          {auto && (
            <Text style={{ color: c.muted, fontSize: 15, lineHeight: 21 }}>
              {t('Son otomatik okuma ({when}): {result}', {
                when: new Date(auto.time).toLocaleString(locale()),
                result: auto.text,
              })}
            </Text>
          )}
          {action('stop', t('Otomatik okumayı kapat'), stop)}
        </>
      )}
      {action('search', t('Adaptör ara'), search)}
      {adapters.map((adapter) => action(adapter.id, adapter.name + '  ›', () => read(adapter)))}
      {reading && (
        <>
          <Text style={{ color: c.text, fontSize: 16 }}>
            {t('Araçtan okunan: {percent} (yaklaşık {litres} L). Göstergenle uyuşuyorsa kaydet.', {
              percent: percentText(Math.round(reading.level * 100)),
              litres: number(reading.level * car.tankLitres, 1),
            })}
          </Text>
          {action('save', t('Tahmini buna göre düzelt'), save)}
        </>
      )}
      {!!status && (
        <Text accessibilityRole="alert" style={{ color: c.amber }}>
          {status}
        </Text>
      )}
    </View>
  );
}
