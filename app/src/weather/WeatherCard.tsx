import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { db } from '../db/database';
import { fleet } from '../db/fleet';
import { useColors } from '../screens/colors';
import { tyreAdvice, weatherAdvice } from './advice';
import { forecast, type Forecast } from './forecast';
import { readTyreCheck, saveTyreCheck } from './tyreStore';

/** The last point of any trip. No new position is asked for. */
const lastPlace = () =>
  db.getFirstSync<{ latitude: number; longitude: number }>(
    'SELECT latitude, longitude FROM trip_point ORDER BY time DESC LIMIT 1',
  );

const checkNow = (temperature: number | null) => ({ time: Date.now(), temperature });

export function WeatherCard() {
  const c = useColors();
  const car = fleet().active;
  const [weather, setWeather] = useState<Forecast>();
  const [check, setCheck] = useState(() => readTyreCheck(car));
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');

  const look = () => {
    const place = lastPlace();
    if (!place) return setStatus('Önce bir yolculuk kaydedilmeli, konum oradan alınıyor.');
    setBusy(true);
    setStatus('Bekle…');
    forecast(place.latitude, place.longitude)
      .then((result) => {
        setWeather(result);
        setNow(Date.now());
        setStatus('');
      })
      .catch(() => setStatus('Hava durumu alınamadı.'))
      .finally(() => setBusy(false));
  };

  const checked = () => {
    const next = checkNow(weather?.temperature ?? null);
    saveTyreCheck(car, next);
    setCheck(next);
    setNow(next.time);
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
  const detail = { color: c.muted, fontSize: 15, lineHeight: 21 };
  const tip = { color: c.text, fontSize: 15, lineHeight: 21 };
  const tyres = tyreAdvice(check, weather?.temperature ?? null, now);
  const tips = weather ? weatherAdvice(weather.days) : [];
  return (
    <View style={{ backgroundColor: c.panel, padding: 16, borderRadius: 18, gap: 6 }}>
      <Text style={{ color: c.text, fontSize: 18, fontWeight: '600' }}>Lastik ve hava</Text>
      <Text style={tip}>
        {tyres ?? `Son lastik kontrolü: ${new Date(check!.time).toLocaleDateString('tr-TR')}.`}
      </Text>
      {weather && (
        <>
          <Text style={tip}>Şu an {Math.round(weather.temperature)}°. Önümüzdeki 3 gün:</Text>
          {(tips.length ? tips : ['Araç için özel bir uyarı yok.']).map((text) => (
            <Text key={text} style={tip}>
              • {text}
            </Text>
          ))}
          <Text style={detail}>Hava verisi: Open-Meteo.com (CC BY 4.0)</Text>
        </>
      )}
      {action('Hava durumuna göre öneri al', look)}
      {action('Lastiklere baktım', checked)}
      <Text style={detail}>
        Öneri alırken son yolculuğunun yaklaşık konumu (10 km kadar) Open-Meteo’ya gönderilir.
      </Text>
      {!!status && (
        <Text accessibilityRole="alert" style={{ color: c.amber }}>
          {status}
        </Text>
      )}
    </View>
  );
}
