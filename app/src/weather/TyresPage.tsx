import { type ReactNode, useCallback, useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { db } from '../db/database';
import { bodyTypeOf } from '../db/fleet';
import { savedFinish } from '../garage/GarageScreen';
import { refused, saved } from '../haptics';
import { useColors } from '../screens/colors';
import { Group } from '../screens/rows';
import { date } from '../screens/trips';
import { currentPlace } from '../tracking/tracker';
import {
  axleOf,
  pressureNumber,
  readPressures,
  showPressure,
  tyreAdvice,
  weatherAdvice,
  WHEEL_NAMES,
  wheelStates,
  WHEELS,
  type Tyres,
  type Wheel,
} from './advice';
import { forecast, type Forecast } from './forecast';
import { recommend } from './recommend';
import { TopCar } from './TopCar';
import { readTyres, saveTyres } from './tyreStore';
import { usualFor } from './usualFor';
import { t } from '../i18n';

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

const currentTime = () => Date.now();

const NO_WHEELS: Record<Wheel, string> = {
  frontLeft: '',
  frontRight: '',
  rearLeft: '',
  rearRight: '',
};
const MISTYPED = 'Bütün değerleri aynı birimle gir: 2,3 (bar), 33 (psi) veya 230 (kPa).';
/** The light grey of a car without a chosen colour. */
const NO_COLOUR = '#8d99a6';

/** One car's tyres on a drawing of the car, and what the coming days' weather asks for. */
export function TyresPage({ carId }: { carId: number }) {
  const c = useColors();
  const { width } = useWindowDimensions();
  const [weather, setWeather] = useState<Forecast>();
  const [weatherStatus, setWeatherStatus] = useState(t('Bugünün havası alınıyor…'));
  const [tyres, setTyres] = useState<Tyres>(() => readTyres(carId));
  const [editing, setEditing] = useState<'label' | 'measured'>();
  const [wheels, setWheels] = useState(NO_WHEELS);
  const [axles, setAxles] = useState({ front: '', rear: '' });
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [car] = useState(() => ({
    color: savedFinish(carId)?.color ?? NO_COLOUR,
    bodyType: bodyTypeOf(carId),
  }));
  const [usual] = useState(() => usualFor(carId));

  const show = useCallback(
    () =>
      todaysWeather().then(
        (result) => {
          if (result) setWeather(result);
          setNow(currentTime());
          setWeatherStatus(result ? '' : t('Hava için konum izni gerekiyor.'));
          return result;
        },
        () => {
          setWeatherStatus(t('Hava durumu alınamadı. İnternetini kontrol et.'));
          return null;
        },
      ),
    [],
  );
  useEffect(() => {
    void show();
  }, [show]);

  const { label, measured } = tyres;
  const keep = (next: Tyres) => {
    try {
      saveTyres(carId, next);
    } catch (e) {
      console.error('Tyres not saved', e);
      refused();
      return setError(t('Kaydedilemedi. Tekrar dene.'));
    }
    saved();
    setTyres(next);
    setNow(currentTime());
    setError('');
    setEditing(undefined);
  };
  const mistyped = () => {
    refused();
    setError(t(MISTYPED));
    AccessibilityInfo.announceForAccessibility(t(MISTYPED));
  };
  const saveLabel = () => {
    const read = readPressures(axles);
    if (!read) return mistyped();
    keep({ ...tyres, label: { ...read.bars, unit: read.unit } });
  };
  const saveMeasured = async () => {
    const read = readPressures(wheels);
    if (!read) return mistyped();
    setBusy(true);
    // With today's temperature, so that a later cold spell can be judged.
    const today = await show();
    setBusy(false);
    keep({
      ...tyres,
      measured: {
        ...read.bars,
        unit: read.unit,
        temperature: today?.temperature ?? null,
        time: currentTime(),
      },
    });
  };
  const open = (what: 'label' | 'measured') => {
    setError('');
    setWheels(NO_WHEELS);
    setAxles({ front: '', rear: '' });
    setEditing(what);
  };

  const recommended = recommend(tyres, usual, weather, now);
  const states = wheelStates(measured, recommended);
  const advice = tyreAdvice(measured, recommended, weather?.temperature ?? null, now);
  const tips = weather ? weatherAdvice(weather.days) : [];
  const measuring = editing === 'measured';

  const button = (name: string, onPress: () => void, filled = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        filled && { backgroundColor: c.accent },
        { opacity: pressed || busy ? 0.55 : 1 },
      ]}
    >
      <Text style={[s.buttonText, { color: filled ? c.onAccent : c.accent }]}>{name}</Text>
    </Pressable>
  );
  const problem = !!error && (
    <Text accessibilityRole="alert" style={[s.text, { color: c.amber }]}>
      {error}
    </Text>
  );
  const input = { color: c.text, borderColor: c.line, backgroundColor: c.bg };

  const wheel = (key: Wheel, i: number): ReactNode => {
    const right = key.endsWith('Right');
    const state = states?.[key];
    const target = recommended && (
      <Text style={[s.small, { color: c.muted }]}>
        {t('Öneri {pressure}', {
          pressure: pressureNumber(recommended[axleOf(key)], recommended.unit),
        })}
      </Text>
    );
    if (measuring)
      return (
        <View key={key} style={s.wheel}>
          <TextInput
            accessibilityLabel={t('{wheel} lastik basıncı', { wheel: t(WHEEL_NAMES[key]) })}
            autoFocus={i === 0}
            value={wheels[key]}
            onChangeText={(text) => {
              setError('');
              setWheels({ ...wheels, [key]: text });
            }}
            placeholder={measured ? pressureNumber(measured[key], measured.unit) : '–'}
            placeholderTextColor={c.muted}
            keyboardType="decimal-pad"
            maxFontSizeMultiplier={1.3}
            style={[s.wheelInput, input]}
          />
          <View style={{ alignItems: 'center' }}>{target}</View>
        </View>
      );
    return (
      <Pressable
        key={key}
        accessibilityRole="button"
        accessibilityHint={t('Ölçtüğün basınçları girersin')}
        disabled={busy}
        onPress={() => open('measured')}
        accessibilityLabel={`${t(WHEEL_NAMES[key])}: ${measured ? showPressure(measured[key], measured.unit) : t('ölçülmedi')}${state === 'low' ? t(', eksik') : state === 'high' ? t(', fazla') : ''}${recommended ? t(', öneri {pressure}', { pressure: showPressure(recommended[axleOf(key)], recommended.unit) }) : ''}`}
        style={[s.wheel, { alignItems: right ? 'flex-start' : 'flex-end' }]}
      >
        <Text
          maxFontSizeMultiplier={1.3}
          style={[
            s.value,
            { color: !measured ? c.muted : state && state !== 'ok' ? c.amber : c.text },
          ]}
        >
          {measured ? pressureNumber(measured[key], measured.unit) : '–'}
          {measured && <Text style={s.unit}> {measured.unit}</Text>}
        </Text>
        {state && (
          <Text style={[s.small, { color: state === 'ok' ? c.muted : c.amber }]}>
            {state === 'ok' ? t('Uygun') : state === 'low' ? t('Eksik') : t('Fazla')}
          </Text>
        )}
        {target}
      </Pressable>
    );
  };
  const drawing = Math.min(170, width * 0.38);
  return (
    <>
      <View style={[s.card, { backgroundColor: c.panel }]}>
        <Text accessibilityRole="header" style={[s.heading, { color: c.text }]}>
          {t('Lastik basıncı')}
        </Text>
        <Text style={[s.title, { color: advice.alert ? c.amber : c.text }]}>{advice.title}</Text>
        {measured && (
          <Text style={[s.small, { color: c.muted }]}>
            {measured.fromCar
              ? t('Araçtan alındı: {day}', { day: date(measured.time) })
              : measured.fromSensors
                ? t('Sensörlerden alındı: {day}', { day: date(measured.time) })
                : t('Son ölçüm: {day}', { day: date(measured.time) })}
          </Text>
        )}
        <View style={s.car}>
          <View style={s.wheels}>{(['frontLeft', 'rearLeft'] as const).map((w) => wheel(w, WHEELS.indexOf(w)))}</View>
          <View accessible={false} importantForAccessibility="no-hide-descendants">
            <TopCar {...car} width={drawing} />
          </View>
          <View style={s.wheels}>{(['frontRight', 'rearRight'] as const).map((w) => wheel(w, WHEELS.indexOf(w)))}</View>
        </View>
        {measuring ? (
          <>
            <Text style={[s.text, { color: c.muted }]}>
              {t('Lastikler soğukken ölç. bar, psi veya kPa yazabilirsin.')}
            </Text>
            {problem}
            {button(busy ? t('Kaydediliyor…') : t('Kaydet'), () => void saveMeasured(), true)}
            {button(t('Vazgeç'), () => setEditing(undefined))}
          </>
        ) : (
          <>
            {advice.notes.map((text) => (
              <Text key={text} style={[s.text, { color: c.muted }]}>
                {text}
              </Text>
            ))}
            {button(
              measured ? t('Yeni ölçüm gir') : t('Basınçları gir'),
              () => open('measured'),
              true,
            )}
          </>
        )}
      </View>

      <Group
        title={recommended?.estimated ? t('Önerilen basınç · tahmini') : t('Önerilen basınç')}
        note={
          !recommended
            ? t(
                'Bu araç için güvenli bir tahmin yok. Doğrusu sürücü kapısının içindeki veya depo kapağındaki etikette yazar.',
              )
            : recommended.estimated
              ? t(
                  'Bu tür araçlarda yaygın olan değerdir, senin aracınınki farklı olabilir. Kapının içindeki veya depo kapağındaki etiket farklıysa etikete uy ve buraya gir.',
                )
              : label?.fromCar
                ? t('Aracın bildirdiği hedef basınca göre.')
                : t('Etiketten girdiğin değere göre. Yük ve kalabalıkta etiketteki yüklü değere uy.')
        }
      >
        {editing === 'label' ? (
          <View style={s.form}>
            <View style={s.two}>
              {(['front', 'rear'] as const).map((axle) => (
                <View key={axle} style={s.half}>
                  <Text style={[s.small, { color: c.muted }]}>
                    {axle === 'front' ? t('Ön') : t('Arka')}
                  </Text>
                  <TextInput
                    accessibilityLabel={
                      axle === 'front' ? t('Önerilen ön basınç') : t('Önerilen arka basınç')
                    }
                    autoFocus={axle === 'front'}
                    value={axles[axle]}
                    onChangeText={(text) => {
                      setError('');
                      setAxles({ ...axles, [axle]: text });
                    }}
                    placeholder={label ? pressureNumber(label[axle], label.unit) : 'bar, psi, kPa'}
                    placeholderTextColor={c.muted}
                    keyboardType="decimal-pad"
                    style={[s.input, input]}
                  />
                </View>
              ))}
            </View>
            {problem}
            {button(t('Kaydet'), saveLabel, true)}
            {button(t('Vazgeç'), () => setEditing(undefined))}
          </View>
        ) : (
          <Pressable
            accessibilityRole="button"
            accessibilityHint={t('Etiketteki değerleri girersin')}
            disabled={busy}
            onPress={() => open('label')}
            style={({ pressed }) => [s.label, { opacity: pressed ? 0.55 : 1 }]}
          >
            <View style={{ flex: 1, gap: 6 }}>
              {recommended && (
                <View style={s.two}>
                  {(['front', 'rear'] as const).map((axle) => (
                    <View key={axle} style={{ flex: 1 }}>
                      <Text style={[s.small, { color: c.muted }]}>
                        {axle === 'front' ? t('Ön') : t('Arka')}
                      </Text>
                      <Text style={[s.value, { color: c.text }]}>
                        {pressureNumber(recommended[axle], recommended.unit)}
                        <Text style={s.unit}> {recommended.unit}</Text>
                      </Text>
                    </View>
                  ))}
                </View>
              )}
              {recommended?.because && (
                <Text style={[s.small, { color: c.muted }]}>{recommended.because}</Text>
              )}
              <Text style={[s.text, { color: c.accent, fontWeight: '600' }]}>
                {label ? t('Etiket değerini değiştir') : t('Etiketteki değeri gir')}
              </Text>
            </View>
          </Pressable>
        )}
      </Group>

      <Group
        title={t('Hava')}
        note={t(
          'Hava için bulunduğun yerin yaklaşık konumu (10 km kadar) Open-Meteo’ya gönderilir. Hava verisi: Open-Meteo.com (CC BY 4.0)',
        )}
      >
        <View style={s.form}>
          {weather && (
            <>
              <Text style={[s.text, { color: c.text }]}>
                {t('Bugün {degrees}°. Önümüzdeki 3 gün:', {
                  degrees: Math.round(weather.temperature),
                })}
              </Text>
              {(tips.length ? tips : [t('Araç için özel bir uyarı yok.')]).map((text) => (
                <Text key={text} style={[s.text, { color: c.text }]}>
                  • {text}
                </Text>
              ))}
            </>
          )}
          {!!weatherStatus && (
            <Text style={[s.text, { color: c.muted }]}>{weatherStatus}</Text>
          )}
        </View>
      </Group>
    </>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: 18, padding: 16, gap: 8 },
  heading: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  title: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  car: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 },
  // As far apart as the axles of the drawing.
  wheels: { flex: 1, alignSelf: 'stretch', justifyContent: 'space-between', paddingVertical: '11%' },
  wheel: { gap: 2, minHeight: 60, justifyContent: 'center' },
  wheelInput: {
    fontSize: 20,
    fontWeight: '600',
    textAlign: 'center',
    borderWidth: 1,
    borderRadius: 14,
    minHeight: 50,
    paddingHorizontal: 4,
  },
  value: { fontSize: 24, lineHeight: 30, fontWeight: '700', fontVariant: ['tabular-nums'] },
  unit: { fontSize: 14, fontWeight: '500' },
  small: { fontSize: 13, lineHeight: 18 },
  text: { fontSize: 15, lineHeight: 21 },
  form: { paddingVertical: 14, gap: 8 },
  two: { flexDirection: 'row', gap: 10 },
  half: { flex: 1, gap: 5 },
  input: { fontSize: 17, padding: 12, borderRadius: 14, borderWidth: 1, minHeight: 50 },
  label: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingVertical: 10, gap: 10 },
  button: { minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
});
