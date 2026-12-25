import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { obdBluetooth, type Adapter } from '../../modules/obd-bluetooth';
import { levelReadings, readHistory } from '../db/history';
import { useColors } from '../screens/colors';
import { number } from '../screens/trips';
import { ObdError, readFuelLevel, startAdapter } from './elm';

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
  const [level, setLevel] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const car = readHistory()?.car;

  useEffect(
    () => () => {
      if (used) void obdBluetooth().disconnect().catch(() => {});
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
      setLevel(undefined);
      const found = await obdBluetooth().scan();
      setAdapters(found);
      setStatus(found.length ? 'Adaptörünü seç.' : 'Yakında adaptör bulunamadı.');
    });

  const read = (adapter: Adapter) =>
    run('Araçtan okunuyor…', async () => {
      const obd = obdBluetooth();
      try {
        await obd.connect(adapter.id);
        await startAdapter(obd.send);
        setLevel(await readFuelLevel(obd.send));
        setStatus('');
      } finally {
        await obd.disconnect();
      }
    });

  const save = () => {
    if (level === undefined) return;
    const problem = addReading(level);
    if (!problem) setLevel(undefined);
    setStatus(problem ? 'Kaydedilemedi.' : 'Tahmin bu değere göre düzeltildi.');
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
    <View style={{ backgroundColor: c.panel, padding: 16, borderRadius: 18, gap: 6 }}>
      <Text style={{ color: c.text, fontSize: 18, fontWeight: '600' }}>
        Araç bağlantısı (isteğe bağlı)
      </Text>
      <Text style={{ color: c.muted, fontSize: 15, lineHeight: 21 }}>
        Kablosuz (Bluetooth LE) OBD-II adaptörün varsa depo seviyesini {car.name} aracından okuyabilirsin. Her
        araç bu bilgiyi vermez. Lastik basıncı OBD-II’den okunmaz.
      </Text>
      {action('search', 'Adaptör ara', search)}
      {adapters.map((adapter) => action(adapter.id, adapter.name + '  ›', () => read(adapter)))}
      {level !== undefined && (
        <>
          <Text style={{ color: c.text, fontSize: 16 }}>
            Araçtan okunan: %{number(level * 100)} (yaklaşık {number(level * car.tankLitres, 1)} L).
            Göstergenle uyuşuyorsa kaydet.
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
