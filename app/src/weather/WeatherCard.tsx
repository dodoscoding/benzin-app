import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { db } from '../db/database';
import { fleet } from '../db/fleet';
import { readHistory } from '../db/history';
import { useColors } from '../screens/colors';
import { currentPlace } from '../tracking/tracker';
import { readPressure, showPressure, tyreAdvice, weatherAdvice, type Tyres } from './advice';
import { forecast, type Forecast } from './forecast';
import { readTyres, saveTyres } from './tyreStore';

/** For when the phone's position can't be read now: the last point of any trip. */
const lastPlace = () =>
  db.getFirstSync<{ latitude: number; longitude: number }>(
    'SELECT latitude, longitude FROM trip_point ORDER BY time DESC LIMIT 1',
  );

/** The weather where the phone is today, or null without any position. */
async function todaysWeather() {
  const place = (await currentPlace().catch(() => null)) ?? lastPlace();
  return place ? forecast(place.latitude, place.longitude) : null;
}

const measurement = (front: number, rear: number, temperature: number | null) => ({
  front,
  rear,
  temperature,
  time: Date.now(),
});

/** Starts afresh for another car: its tyres must neither show up nor be saved for this one. */
export function WeatherCard() {
  const car = fleet().active;
  return <CarWeather key={car} car={car} />;
}

function CarWeather({ car }: { car: number }) {
  const c = useColors();
  const [weather, setWeather] = useState<Forecast>();
  const [tyres, setTyres] = useState<Tyres>(() => readTyres(car));
  const [editing, setEditing] = useState<'label' | 'measured'>();
  const [front, setFront] = useState('');
  const [rear, setRear] = useState('');
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('Bugünün havası alınıyor…');

  const show = useCallback(
    () =>
      todaysWeather().then(
        (result) => {
          if (result) setWeather(result);
          setNow(Date.now());
          setStatus(result ? '' : 'Hava için konum izni gerekiyor.');
          return result;
        },
        () => {
          setStatus('Hava durumu alınamadı. İnternetini kontrol et.');
          return null;
        },
      ),
    [],
  );

  useEffect(() => {
    void show();
  }, [show]);

  const open = (what: 'label' | 'measured') => {
    setEditing(what);
    setFront('');
    setRear('');
    setStatus('');
  };

  const save = async () => {
    const a = readPressure(front);
    const b = readPressure(rear);
    if (!a || !b || a.unit !== b.unit)
      return setStatus('İki değeri de aynı birimle gir: bar (2,3) veya psi (33).');
    setBusy(true);
    let next: Tyres;
    if (editing === 'label') next = { ...tyres, label: { front: a.bar, rear: b.bar, unit: a.unit } };
    else {
      setStatus('Bugünün havası alınıyor…');
      const today = await show();
      next = { ...tyres, measured: measurement(a.bar, b.bar, today?.temperature ?? null) };
      setNow(next.measured!.time);
    }
    saveTyres(car, next);
    setTyres(next);
    setEditing(undefined);
    setBusy(false);
  };

  const action = (label: string, onPress: () => void) => (
    <Pressable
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
      keyboardType="decimal-pad"
      style={{ color: c.text, borderColor: c.line, borderWidth: 1, borderRadius: 10, padding: 12 }}
    />
  );
  const detail = { color: c.muted, fontSize: 15, lineHeight: 21 };
  const tip = { color: c.text, fontSize: 15, lineHeight: 21 };
  const name = readHistory()?.car.name;
  const tips = weather ? weatherAdvice(weather.days) : [];
  const { label } = tyres;
  return (
    <View style={{ backgroundColor: c.panel, padding: 16, borderRadius: 18, gap: 6 }}>
      <Text style={{ color: c.text, fontSize: 18, fontWeight: '600' }}>Lastik ve hava</Text>
      {weather && <Text style={tip}>Bugün {Math.round(weather.temperature)}°.</Text>}
      {tyreAdvice(tyres, weather?.temperature ?? null, now).map((text) => (
        <Text key={text} style={tip}>
          {text}
        </Text>
      ))}
      {label && (
        <Text style={detail}>
          {name} etiketi: ön {showPressure(label.front, label.unit)}, arka{' '}
          {showPressure(label.rear, label.unit)}
        </Text>
      )}
      {editing ? (
        <>
          <Text style={detail}>
            {editing === 'label'
              ? 'Sürücü kapısının içindeki veya depo kapağındaki etikette yazan değerleri gir. Her model ve lastik ölçüsü farklıdır.'
              : 'Lastikler soğukken ölçtüğün değerleri gir.'}
          </Text>
          {field('Ön (bar veya psi)', front, setFront)}
          {field('Arka (bar veya psi)', rear, setRear)}
          {action('Kaydet', () => void save())}
          {action('Vazgeç', () => setEditing(undefined))}
        </>
      ) : (
        <>
          {action(label ? 'Etiket değerini değiştir' : 'Etiket değerini gir', () => open('label'))}
          {label && action('Ölçtüğüm basıncı gir', () => open('measured'))}
        </>
      )}
      {weather && (
        <>
          <Text style={tip}>Önümüzdeki 3 gün:</Text>
          {(tips.length ? tips : ['Araç için özel bir uyarı yok.']).map((text) => (
            <Text key={text} style={tip}>
              • {text}
            </Text>
          ))}
          <Text style={detail}>Hava verisi: Open-Meteo.com (CC BY 4.0)</Text>
        </>
      )}
      <Text style={detail}>
        Hava için bulunduğun yerin yaklaşık konumu (10 km kadar) Open-Meteo’ya gönderilir.
      </Text>
      {!!status && (
        <Text accessibilityRole="alert" style={{ color: c.amber }}>
          {status}
        </Text>
      )}
    </View>
  );
}
