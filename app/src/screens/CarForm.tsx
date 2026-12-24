import { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  KeyboardAvoidingView,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { readHistory, saveCarAndLevel } from '../db/history';
import type { BodyType } from '../db/rules';
import { fuelState } from '../fuel/fuelState';
import { CAR_MESSAGES, carFields, typedCar, type CarFields } from './carFields';
import { useColors } from './colors';
import { LevelGauge } from './LevelGauge';

const INPUTS = [
  { key: 'name', label: 'Araç adı', keyboard: 'default' },
  { key: 'tank', label: 'Depo kapasitesi (L)', keyboard: 'decimal-pad' },
  { key: 'average', label: 'Ortalama tüketim (L/100 km)', keyboard: 'decimal-pad' },
] as const;

const BODY_TYPES: [BodyType, string][] = [
  ['sedan', 'Sedan'],
  ['hatchback', 'Hatchback'],
  ['suv', 'SUV'],
];

/** Saves or changes the car. A plain stand-in until the setup screen (#17) replaces it. */
export function CarForm({
  onSaved,
  onExit,
  onTyped,
}: {
  onSaved: (firstCar: boolean) => void;
  onExit: () => void;
  /** Says whether the form holds something typed, which a tap on the widget must not lose. */
  onTyped: (typed: boolean) => void;
}) {
  const c = useColors();
  const [fields, setFields] = useState(() => carFields(readHistory()?.car));
  const [isFirstCar] = useState(() => !readHistory());
  // Decided once, so the question stays while a failed save is tried again.
  const [asksLevel] = useState(() => {
    const history = readHistory();
    return !history || fuelState(history).estimate.fuel === null;
  });
  const [level, setLevel] = useState<number | null>(null);
  const [error, setError] = useState('');
  useEffect(() => () => onTyped(false), [onTyped]);
  const change = (changed: Partial<CarFields>) => {
    onTyped(true);
    setFields({ ...fields, ...changed });
    setError('');
  };
  function save(confirmed: boolean) {
    try {
      const problem = saveCarAndLevel(typedCar(fields), level, confirmed);
      if (problem === 'unusualValues') {
        Alert.alert(
          'Değerler alışılmadık',
          `Depo ${fields.tank} L, tüketim ${fields.average} L/100 km. Doğru mu?`,
          [
            { text: 'Düzelt', style: 'cancel' },
            { text: 'Doğru, kaydet', onPress: () => save(true) },
          ],
        );
      } else if (problem === 'levelNotSaved') {
        setError('Araç kaydedildi ama yakıt seviyesi kaydedilemedi. Tekrar dene.');
      } else if (problem) setError(CAR_MESSAGES[problem]);
      else onSaved(isFirstCar);
    } catch (e) {
      console.error('Car not saved', e);
      setError('Kaydedilemedi. Tekrar dene.');
    }
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style="auto" />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.page}>
          <Text accessibilityRole="header" style={[s.title, { color: c.text }]}>
            Araç bilgileri
          </Text>
          {INPUTS.map(({ key, label, keyboard }) => (
            <View key={key} style={{ gap: 6 }}>
              <Text style={{ color: c.text }}>{label}</Text>
              <TextInput
                accessibilityLabel={label}
                value={fields[key]}
                onChangeText={(text) => change({ [key]: text })}
                keyboardType={keyboard}
                style={[s.input, { backgroundColor: c.panel, color: c.text, borderColor: c.muted }]}
              />
            </View>
          ))}
          <View style={s.row}>
            {BODY_TYPES.map(([bodyType, label]) => {
              const selected = fields.bodyType === bodyType;
              return (
                <Pressable
                  key={bodyType}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  onPress={() => change({ bodyType })}
                  style={[s.choice, { backgroundColor: selected ? c.accent : c.panel }]}
                >
                  <Text style={{ color: selected ? c.onAccent : c.text }}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
          {asksLevel && (
            <LevelGauge
              level={level}
              onChange={(chosen) => {
                onTyped(true);
                setLevel(chosen);
                setError('');
              }}
            />
          )}
          {!!error && (
            <Text accessibilityRole="alert" style={{ color: c.amber }}>
              {error}
            </Text>
          )}
          <Button title="Kaydet" onPress={() => save(false)} />
          <Button title="Vazgeç" onPress={onExit} />
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  page: { padding: 22, gap: 16 },
  title: { fontSize: 20, fontWeight: '600' },
  input: { fontSize: 17, padding: 12, borderRadius: 14, borderWidth: 1 },
  row: { flexDirection: 'row', gap: 8 },
  choice: {
    flex: 1,
    minHeight: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
