import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { obdBluetooth, type Adapter } from '../../modules/obd-bluetooth';
import { levelReadings, readHistory } from '../db/history';
import { fleet } from '../db/fleet';
import { forgetAdapter, lastRead, rememberAdapter, rememberedAdapter } from '../liveFuel/store';
import { useColors } from '../screens/colors';
import { number } from '../screens/trips';
import { ObdError } from './elm';
import { inTurn, readAdapter } from './session';

const PROBLEMS = {
  noCar: 'Araçtan yanıt gelmedi. Kontağı açıp tekrar dene.',
  unsupported:
    'Bu araç depo seviyesini OBD üzerinden bildirmiyor. Uygulama tahmin etmeye devam eder.',
};

const message = (error: unknown) =>
  error instanceof ObdError
    ? PROBLEMS[error.problem]
    : error instanceof Error
      ? error.message
      : 'Adaptöre ulaşılamadı.';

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
    run('Adaptör aranıyor…', async () => {
      used = true;
      setReading(undefined);
      const found = await inTurn((obd) => obd.scan());
      setAdapters(found);
      setStatus(found.length ? 'Adaptörünü seç.' : 'Yakında adaptör bulunamadı.');
    });

  const read = (adapter: Adapter) =>
    run('Araçtan okunuyor…', async () => {
      const carId = fleet().active;
      const level = await readAdapter(adapter.id);
      setReading({ level, id: adapter.id, carId });
      setStatus('');
    });

  const save = () => {
    if (!reading) return;
    // The driver may have switched cars since the reading.
    if (fleet().active !== reading.carId) return setStatus('Aktif araç değişti. Tekrar oku.');
    if (addReading(reading.level)) return setStatus('Kaydedilemedi.');
    const next = { id: reading.id, carId: reading.carId };
    rememberAdapter(next);
    setRemembered(next);
    setReading(undefined);
    setStatus('Tahmin bu değere göre düzeltildi. Bundan sonra uygulama açılınca kendisi okur.');
  };

  const stop = () => {
    forgetAdapter();
    setRemembered(null);
    setStatus('Otomatik okuma kapatıldı.');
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
        Araç bağlantısı (isteğe bağlı)
      </Text>
      <Text style={{ color: c.muted, fontSize: 15, lineHeight: 21 }}>
        Kablosuz (Bluetooth LE) OBD-II adaptörün varsa depo seviyesini {car.name} aracından
        okuyabilirsin. Her araç bu bilgiyi vermez. Lastik basıncı OBD-II’den okunmaz.
      </Text>
      {remembered?.carId === fleet().active && (
        <>
          <Text style={{ color: c.text, fontSize: 15, lineHeight: 21 }}>
            Otomatik okuma açık: uygulama açılınca depo seviyesi adaptörden alınır.
          </Text>
          {auto && (
            <Text style={{ color: c.muted, fontSize: 15, lineHeight: 21 }}>
              Son otomatik okuma ({new Date(auto.time).toLocaleString('tr-TR')}
              ): {auto.text}
            </Text>
          )}
          {action('stop', 'Otomatik okumayı kapat', stop)}
        </>
      )}
      {action('search', 'Adaptör ara', search)}
      {adapters.map((adapter) => action(adapter.id, adapter.name + '  ›', () => read(adapter)))}
      {reading && (
        <>
          <Text style={{ color: c.text, fontSize: 16 }}>
            Araçtan okunan: %{number(reading.level * 100)} (yaklaşık{' '}
            {number(reading.level * car.tankLitres, 1)} L). Göstergenle uyuşuyorsa kaydet.
          </Text>
          {action('save', 'Tahmini buna göre düzelt', save)}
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
