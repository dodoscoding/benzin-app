import { fleet, removedCars, restoreCar } from '../db/fleet';
import { Garage, GarageImage, savedFinish, saveFinish } from '../garage/GarageScreen';
import { autoPhoto } from '../garage/autoPhoto';
import { photoFor, photoWhileTyping } from '../garage/formPhoto';
import { findCar } from '../garage/garage';
import { type ComponentRef, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Alert,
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
import { addCar, readHistory, saveCarAndLevel } from '../db/history';
import type { BodyType } from '../db/rules';

import { CAR_MESSAGES, carFields, typedCar, type CarFields } from './carFields';
import { useColors } from './colors';
import { LevelGauge } from './LevelGauge';
import { askToRemoveCar } from './removeCarDialog';

import { SpecPicker } from './SpecPicker';
import { queryFor, type Spec } from './specs';
const INPUTS = [
  { key: 'name', label: 'Araca verdiğin isim', keyboard: 'default' },
  { key: 'tank', label: 'Depo kapasitesi (L)', keyboard: 'decimal-pad' },
  { key: 'average', label: 'Ortalama tüketim (L/100 km)', keyboard: 'decimal-pad' },
] as const;

const BODY_TYPES: [BodyType, string][] = [
  ['sedan', 'Sedan'],
  ['hatchback', 'Hatchback'],
  ['suv', 'SUV'],
];

/** Saves or changes the car. An omitted level keeps the current estimate. */
export function CarForm({
  onSaved,
  onExit,
  onRemoved,
  onTyped,
  adding = false,
  covered = false,
}: {
  adding?: boolean;
  /** Something still lies over the form. */
  covered?: boolean;
  /** `restored` says that a removed car was brought back instead of a new one saved. */
  onSaved: (restored?: boolean) => void;
  onExit?: () => void;
  /** Offers to remove the car, and is called once it is gone. */
  onRemoved?: () => void;
  /** Says whether the form holds something typed or chosen, which a tap on the widget must not lose. */
  onTyped?: (typed: boolean) => void;
}) {
  const c = useColors();
  const [picker, setPicker] = useState(false);
  const [spec, setSpec] = useState<Spec>();

  const [modelHint, setModelHint] = useState('');
  const [garage, openGarage] = useState(false);
  const [finish, select] = useState(() => (!adding && readHistory() ? savedFinish() : undefined));
  /** The picture that was saved or picked. One that only follows the typed name gives way to it. */
  const [chosen, setChosen] = useState(finish);
  const [fields, setFields] = useState(() => carFields(adding ? undefined : readHistory()?.car));
  const [level, setLevel] = useState<number | null>(null);
  const [owner] = useState(() => fleet().active);
  const [error, setError] = useState('');
  useEffect(() => () => onTyped?.(false), [onTyped]);
  const title = useRef<ComponentRef<typeof Text>>(null);
  const wasCovered = useRef(covered);
  useEffect(() => {
    // VoiceOver found nothing to read under the cover, so it is told where the form starts.
    if (wasCovered.current && !covered && title.current)
      AccessibilityInfo.sendAccessibilityEvent(title.current, 'focus');
    wasCovered.current = covered;
  }, [covered]);
  const change = (changed: Partial<CarFields>) => {
    onTyped?.(true);
    setFields({ ...fields, ...changed });
    setError('');
  };
  function choosePhoto(photo: typeof finish) {
    onTyped?.(true);
    select(photo);
    setChosen(photo);
  }
  function save(confirmed: boolean) {
    // The question about unusual values outlives the form, and a widget may have opened another car.
    if (!adding && fleet().active !== owner)
      return Alert.alert('Aktif araç değişti. Lütfen tekrar dene.');
    try {
      const problem = (adding ? addCar : saveCarAndLevel)(typedCar(fields), level, confirmed);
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
      else {
        try {
          saveFinish(finish);
        } catch {
          Alert.alert(
            'Araç kaydedildi',
            'Görsel seçimi kaydedilemedi. Garajdan tekrar seçebilirsin.',
          );
        }
        onSaved();
      }
    } catch (e) {
      console.error('Car not saved', e);
      setError('Kaydedilemedi. Tekrar dene.');
    }
  }
  const model = findCar(finish?.id);
  if (picker)
    return (
      <SpecPicker
        initial={modelHint || (model ? queryFor(model.name) : queryFor(fields.name))}
        close={() => setPicker(false)}
        choose={(item) => {
          change({
            tank: String(item.tank),
            average: String(item.average).replace('.', ','),
            name: fields.name.trim() ? fields.name : item.label,
          });
          choosePhoto(photoFor(item.label, item.from, [finish, chosen]));
          setModelHint('');
          setSpec(item);
          setPicker(false);
        }}
      />
    );
  if (garage)
    return (
      <Garage
        initial={finish}
        onExit={() => openGarage(false)}
        onModel={(item) => {
          const name = queryFor(item.name, item.year);
          setModelHint(name);
          setSpec(undefined);
          choosePhoto(photoFor(name, undefined, [finish, chosen]));
          change({
            name:
              fields.name && fields.name !== model?.name && fields.name !== modelHint
                ? fields.name
                : name,
            bodyType: /hatchback/i.test(item.name)
              ? 'hatchback'
              : /suv|crossover/i.test(item.name)
                ? 'suv'
                : fields.bodyType,
          });
          openGarage(false);
        }}
        onSave={(choice) => {
          const car = findCar(choice.id);
          setModelHint('');
          if (
            car &&
            (!fields.name.trim() ||
              fields.name === modelHint ||
              (finish && fields.name === findCar(finish.id)?.name))
          )
            change({ name: car.name });
          if (choice.id !== finish?.id) setSpec(undefined);
          choosePhoto(choice);
          openGarage(false);
        }}
      />
    );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style="auto" />
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.page}>
          <Text ref={title} accessibilityRole="header" style={[s.title, { color: c.text }]}>
            {onExit && !adding ? 'Araç bilgileri' : 'Aracını ekle'}
          </Text>
          <Text style={{ color: c.muted, lineHeight: 21 }}>
            {onExit && !adding
              ? 'Değişiklikler mevcut aracına uygulanır. Geçmiş kayıtların korunur.'
              : 'Aracına bir isim ver. Depo ve tüketim bilgilerini modelden otomatik doldurabilirsin.'}
          </Text>
          {!onExit &&
            removedCars().map((vehicle) => (
              <Pressable
                key={vehicle.id}
                accessibilityRole="button"
                style={{ paddingVertical: 12 }}
                onPress={() => {
                  restoreCar(vehicle.id);
                  onSaved(true);
                }}
              >
                <Text style={{ color: c.accent }}>
                  {vehicle.name} · #{vehicle.id} aracını geri getir
                </Text>
              </Pressable>
            ))}
          {finish && <GarageImage finish={finish} />}
          <Pressable
            accessibilityRole="button"
            style={{ backgroundColor: c.panel, borderRadius: 14, padding: 16 }}
            onPress={() => openGarage(true)}
          >
            <Text style={{ color: c.accent, fontWeight: '600' }}>
              {finish ? 'Garaj · Görseli değiştir  ›' : 'Garajdan marka ve model seç  ›'}
            </Text>
          </Pressable>
          {finish && (
            <Pressable
              accessibilityRole="button"
              style={{ minHeight: 44, justifyContent: 'center' }}
              onPress={() => choosePhoto(undefined)}
            >
              <Text style={{ color: c.accent }}>Genel kasa görseline dön</Text>
            </Pressable>
          )}
          {INPUTS.map(({ key, label, keyboard }) => (
            <View key={key} style={{ gap: 6 }}>
              {key === 'tank' && (
                <>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => setPicker(true)}
                    style={{
                      backgroundColor: c.panel,
                      padding: 16,
                      borderRadius: 14,
                      marginBottom: 8,
                    }}
                  >
                    <Text style={{ color: c.accent, fontWeight: '600', fontSize: 16 }}>
                      Yakıt bilgilerini otomatik doldur ›
                    </Text>
                    <Text style={{ color: c.muted, marginTop: 6 }}>
                      {spec
                        ? spec.label + ' · Katalog tahmini'
                        : model
                          ? model.name + ' · ' + model.year
                          : modelHint || 'Marka, model ve motor seç'}
                    </Text>
                  </Pressable>
                </>
              )}
              <Text style={{ color: c.text }}>{label}</Text>
              <TextInput
                accessibilityLabel={label}
                value={fields[key]}
                selectTextOnFocus={key === 'name'}
                placeholder={key === 'name' ? 'Örn. Kara Şimşek' : undefined}
                placeholderTextColor={c.muted}
                onChangeText={(text) => {
                  if (key !== 'name') setSpec(undefined);
                  else {
                    select(photoWhileTyping(text, finish, chosen));
                    if (autoPhoto(text)) setModelHint(text);
                  }
                  change({ [key]: text });
                }}
                keyboardType={keyboard}
                style={[s.input, { backgroundColor: c.panel, color: c.text, borderColor: c.muted }]}
              />
            </View>
          ))}
          {!finish && (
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
          )}
          {onExit && !adding && (
            <Text style={{ color: c.muted }}>
              Yeni seviye seçersen yakıt tahmini bu değerden devam eder.
            </Text>
          )}
          <LevelGauge
            level={level}
            onChange={(chosen) => {
              onTyped?.(true);
              setLevel(chosen);
              setError('');
            }}
          />
          {!!error && (
            <Text accessibilityRole="alert" style={{ color: c.amber }}>
              {error}
            </Text>
          )}
          <Pressable
            accessibilityRole="button"
            style={{
              backgroundColor: c.accent,
              padding: 16,
              borderRadius: 26,
              alignItems: 'center',
            }}
            onPress={() => save(false)}
          >
            <Text style={{ color: c.onAccent, fontWeight: '600', fontSize: 16 }}>
              {onExit ? 'Kaydet' : 'Aracımı kaydet'}
            </Text>
          </Pressable>
          {onExit && (
            <Pressable
              accessibilityRole="button"
              onPress={onExit}
              style={{ alignItems: 'center', minHeight: 44 }}
            >
              <Text style={{ color: c.accent }}>Vazgeç</Text>
            </Pressable>
          )}
          {onRemoved && (
            <Pressable
              accessibilityRole="button"
              onPress={() =>
                askToRemoveCar(fleet().active, readHistory()?.car.name ?? 'Araç', onRemoved)
              }
              style={{ alignItems: 'center', justifyContent: 'center', minHeight: 44 }}
            >
              <Text style={{ color: '#dc4747', fontWeight: '600' }}>Aracı kaldır</Text>
            </Pressable>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  page: { padding: 22, gap: 16 },
  title: { fontSize: 26, fontWeight: '600' },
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
