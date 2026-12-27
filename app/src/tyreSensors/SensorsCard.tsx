import { useEffect, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';
import { saved } from '../haptics';
import { notSaved, sensorsSaved } from '../popup/results';
import { useRetry } from '../popup/useRetry';
import { locale, t, type Text as Words } from '../i18n';
import { useColors } from '../screens/colors';
import { s } from '../screens/rows';
import { showPressure, WHEELS, type Wheel } from '../weather/advice';
import { ON_A_TYRE } from './decode';
import { followSensors, listen } from './listen';
import {
  carOf,
  forgetSensorsOf,
  onSensorsSaved,
  readSensors,
  saveSensors,
  type Sensor,
  type Sensors,
} from './store';

export const WHEEL_LABELS: Record<Wheel, Words> = {
  frontLeft: 'Ön sol',
  frontRight: 'Ön sağ',
  rearLeft: 'Arka sol',
  rearRight: 'Arka sağ',
};

/** Finds out which sensor is on which wheel: the driver screws them on one after the other. */
export function SensorsCard({ carId }: { carId: number }) {
  const c = useColors();
  const [sensors, setSensors] = useState(() => readSensors(carId));
  /** The wheels chosen so far while pairing. */
  const [chosen, setChosen] = useState<Partial<Sensors>>();
  const [nearby, setNearby] = useState<Record<string, Sensor>>({});
  const [problem, setProblem] = useState('');
  const pairing = !!chosen;

  useEffect(() => onSensorsSaved(() => setSensors(readSensors(carId))), [carId]);
  useEffect(() => {
    if (!pairing) return;
    try {
      return listen({
        sensor: (id, bar) => {
          setProblem('');
          // Another car's sensor can't be on this one too.
          if (bar >= ON_A_TYRE && (carOf(id)?.carId ?? carId) === carId)
            setNearby((all) => ({ ...all, [id]: { id, bar, time: Date.now() } }));
        },
        unavailable: () => setProblem(t('Bluetooth kapalı veya izin verilmemiş.')),
      });
    } catch (error) {
      console.warn('Tyre sensors', error);
    }
  }, [pairing, carId]);

  const wheel = chosen && WHEELS.find((one) => !chosen[one]);
  const taken = Object.values(chosen ?? {}).map(({ id }) => id);
  const free = Object.values(nearby).filter(({ id }) => !taken.includes(id));

  const retrying = useRetry();
  const store = (all: Sensors) => {
    try {
      saveSensors(carId, all);
    } catch (error) {
      console.error('Sensors not saved', error);
      // Kept, so that all four needn't be found again.
      setChosen(all);
      notSaved(retrying.button(), t('Seçtiğin sensörler duruyor.'));
      return;
    }
    sensorsSaved();
    setChosen(undefined);
    followSensors();
  };
  useEffect(() =>
    retrying.keep(() => {
      if (!chosen || WHEELS.some((one) => !chosen[one])) return false;
      store(chosen as Sensors);
    }),
  );
  const choose = (sensor: Sensor) => {
    if (!wheel) return;
    const next = { ...chosen, [wheel]: sensor };
    if (WHEELS.some((one) => !next[one])) {
      // Felt for each wheel. After the last one the popup does that.
      saved();
      AccessibilityInfo.announceForAccessibility(
        t('{wheel} kaydedildi', { wheel: t(WHEEL_LABELS[wheel]) }),
      );
      return setChosen(next);
    }
    store(next as Sensors);
  };

  const text = { color: c.muted, fontSize: 15, lineHeight: 21 };
  const action = (key: string, label: string, onPress: () => void) => (
    <Pressable
      key={key}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48,
        justifyContent: 'center',
        opacity: pressed ? 0.55 : 1,
      })}
    >
      <Text style={{ fontWeight: '600', fontSize: 16, color: c.accent }}>{label}</Text>
    </Pressable>
  );
  const values = chosen ?? sensors;
  return (
    <>
      <Text style={text}>
        {pairing
          ? t(
              'Sensörleri sibop kapağının yerine, sırayla tak. Bulunan sensöre dokunursan o tekere eşlenir.',
            )
          : t(
              'Bluetooth yayınında adı “BR” olan sibop sensörleri okunur. Bu bağlantı gerçek sensörle henüz denenmedi.',
            )}
      </Text>
      {values && (
        <View style={[s.group, { backgroundColor: c.panel }]}>
          {WHEELS.map((one, i) => (
            <View
              key={one}
              style={[
                s.row,
                i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line },
              ]}
            >
              <Text style={[s.label, { color: c.text }]}>{t(WHEEL_LABELS[one])}</Text>
              <Text style={[s.label, s.end, { color: one === wheel ? c.accent : c.muted }]}>
                {values[one]
                  ? showPressure(values[one].bar, 'bar')
                  : one === wheel
                    ? t('Şimdi tak, dinleniyor…')
                    : t('Sırada')}
              </Text>
            </View>
          ))}
        </View>
      )}
      <View
        style={{
          backgroundColor: c.panel,
          borderRadius: 18,
          paddingHorizontal: 16,
          paddingVertical: 6,
        }}
      >
        {pairing ? (
          <>
            {wheel &&
              free.map((sensor) =>
                action(
                  sensor.id,
                  t('{pressure} bulundu, {wheel} tekere eşle', {
                    pressure: showPressure(sensor.bar, 'bar'),
                    wheel: t(WHEEL_LABELS[wheel]).toLocaleLowerCase(locale()),
                  }),
                  () => choose(sensor),
                ),
              )}
            {/* All four chosen and still pairing: saving them failed. */}
            {!wheel && action('save', t('Kaydet'), () => store(chosen as Sensors))}
            {action('cancel', t('Vazgeç'), () => setChosen(undefined))}
          </>
        ) : (
          <>
            {action('pair', sensors ? t('Yeniden eşle') : t('Sensörleri bağla'), () => {
              setNearby({});
              setProblem('');
              setChosen({});
            })}
            {sensors &&
              action('forget', t('Sensörleri kaldır'), () => {
                forgetSensorsOf(carId);
              })}
          </>
        )}
        {!!problem && pairing && (
          <Text
            accessibilityRole="alert"
            style={{ color: c.amber, fontSize: 15, paddingBottom: 10 }}
          >
            {problem}
          </Text>
        )}
      </View>
      <Text style={[s.note, { color: c.muted }]}>
        {t(
          'Park halinde sensörler birkaç dakikada bir yayın yapar. Değerler uygulama açıkken okunur.',
        )}
      </Text>
    </>
  );
}
