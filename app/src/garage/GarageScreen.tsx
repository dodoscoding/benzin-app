import { useState, useEffect, useMemo } from 'react';
import {
  ActivityIndicator,
  Linking,
  Image,
  NativeModules,
  Button,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  SafeAreaView,
  View,
} from 'react-native';
import storage from 'expo-sqlite/kv-store';
import { useColors } from '../screens/colors';
import { CarShadow } from '../screens/SceneBackground';
import {
  findCar,
  loadBase,
  paint,
  readFinish,
  red,
  validColor,
  wheelLine,
  type Finish,
} from './garage';

import { browse, type ModelChoice } from './browse';
import { searchModels, type Model } from './models';
import { changed } from '../db/changes';
import { setArtwork } from '../widget/artwork';

import { fleet } from '../db/fleet';
import { cacheKey, colorKey, selectedKey } from './garageStore';
const recent = new Map<string, string>();
/** Where the wheels are in each picture that stood on a road. */
const wheels = new Map<string, number>();
/** Where they come to stand, whatever the picture. */
const WHEELS_AT = 0.86;

export function savedFinish(id = fleet().active) {
  try {
    return readFinish(storage.getItemSync(selectedKey(id)));
  } catch {
    return undefined;
  }
}
function root() {
  const url = process.env.EXPO_PUBLIC_GARAGE_URL;
  if (url?.startsWith('https://')) return url;
  if (!__DEV__ || process.env.EXPO_PUBLIC_GARAGE_LOCAL !== '1') return '';
  const source = NativeModules.SourceCode;
  const bundle = source?.getConstants?.().scriptURL ?? source?.scriptURL ?? '';
  const host = bundle.match(/^https?:\/\/[^/]+/i)?.[0];
  return host ? host + '/garage/v1' : '';
}
const colors = [
  ['Siyah', '#17191e'],
  ['Beyaz', '#f6f5ef'],
  ['Gümüş', '#a6b0bb'],
  ['Kırmızı', red],
  ['Mavi', '#225297'],
  ['Yeşil', '#145646'],
  ['Mor', '#7927da'],
];
export function GarageImage({
  finish,
  shareWithWidget = false,
  standing = false,
}: {
  finish: Finish;
  shareWithWidget?: boolean;
  /** On a road: with a shadow, and every car's wheels at the same height. */
  standing?: boolean;
}) {
  const [height, setHeight] = useState(0);
  const { id, color } = finish;
  const renderedKey = id + ':' + color;
  const [base, setBase] = useState<{ id: string; png: string }>();
  const [image, setImage] = useState<{ id: string; color: string; uri: string } | undefined>(() => {
    const uri = recent.get(renderedKey);
    return uri ? { id, color, uri } : undefined;
  });
  useEffect(() => {
    if (shareWithWidget && image?.id === id && image.color === color)
      setArtwork({ id, color }, image.uri);
  }, [image, shareWithWidget, id, color]);
  const [failed, fail] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(() => controller.abort(), 15000);
    async function run() {
      if (!retry) {
        const value =
          (await storage.getItemAsync(cacheKey + '.' + id).catch(() => null)) ??
          (await storage.getItemAsync(cacheKey).catch(() => null));
        if (value?.startsWith(id + ':')) {
          if (active) setBase({ id, png: value.slice(id.length + 1) });
          return;
        }
      }
      const png = await loadBase(id, root(), controller.signal);
      if (active) setBase({ id, png });
    }
    run()
      .catch(() => {
        if (active) fail(true);
      })
      .finally(() => clearTimeout(timer));
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [id, retry]);
  useEffect(() => {
    if (base?.id !== id) return;
    const timer = setTimeout(() => {
      try {
        const png = paint(base.png, color);
        if (standing && !wheels.has(id)) wheels.set(id, wheelLine(base.png));
        const uri = 'data:image/png;base64,' + png;
        setImage({ id, color, uri });
        recent.set(id + ':' + color, uri);
        if (recent.size > 5) recent.delete(recent.keys().next().value!);
        fail(false);
      } catch {
        fail(true);
      }
    }, 60);
    return () => clearTimeout(timer);
  }, [base, id, color, shareWithWidget, standing]);
  useEffect(() => {
    if (base && image?.id === base.id)
      void storage.setItemAsync(cacheKey + '.' + base.id, base.id + ':' + base.png).catch(() => {});
  }, [base, image?.id]);
  if (failed)
    return (
      <Button
        title="Görsel yüklenemedi · Tekrar dene"
        onPress={() => {
          fail(false);
          setBase(undefined);
          setRetry((n) => n + 1);
        }}
      />
    );
  if (image?.id !== id || image.color !== color)
    return <ActivityIndicator style={{ height: 160 }} />;
  const line = standing ? (wheels.get(id) ?? WHEELS_AT) : WHEELS_AT;
  return (
    <View onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      {standing && height > 0 && (
        <CarShadow width={height * 1.4} bottom={height * (1 - WHEELS_AT) + 7} />
      )}
      <Image
        accessibilityLabel={findCar(id)?.name}
        source={{ uri: image.uri }}
        resizeMode="contain"
        style={{
          width: '100%',
          aspectRatio: 1.5,
          maxHeight: 230,
          transform: [{ translateY: height * (WHEELS_AT - line) }],
        }}
        onError={() => fail(true)}
      />
    </View>
  );
}

export function saveFinish(finish?: Finish) {
  if (!finish) {
    storage.removeItemSync(selectedKey(fleet().active));
    changed();
    return;
  }
  const uri = recent.get(finish.id + ':' + finish.color);
  if (uri) setArtwork(finish, uri);
  storage.setItemSync(colorKey(finish.id), finish.color);
  storage.setItemSync(selectedKey(fleet().active), JSON.stringify(finish));
  changed();
}

export function Garage({
  initial,
  onExit,
  onSave,
  onModel,
}: {
  onModel?: (model: Model) => void;
  initial?: Finish;
  onExit: () => void;
  onSave: (choice: Finish) => void;
}) {
  const c = useColors();
  const [query, setQuery] = useState('');
  const [id, choose] = useState(initial?.id);
  const [color, setColor] = useState(initial?.color ?? red);
  const car = findCar(id);
  const meter = car && 'provider' in car && car.provider === 'Meter';
  const [kktc, setKktc] = useState(false);
  const [choice, pick] = useState<ModelChoice>();
  const [year, setYear] = useState('');
  const results = useMemo(() => browse(query, kktc), [query, kktc]);
  const [limit, setLimit] = useState(20);
  const models = useMemo(
    () =>
      onModel && !kktc
        ? searchModels(query).filter(
            (m) => !results.some((r) => m.name === r.name && m.year === r.year),
          )
        : [],
    [query, results, onModel, kktc],
  );

  const input = {
    color: c.text,
    backgroundColor: c.panel,
    padding: 14,
    borderRadius: 14,
    fontSize: 17,
  };
  const heading = { color: c.text, fontSize: 20, fontWeight: '600' as const };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView
        key={id ?? 'list'}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ gap: 16, padding: 22 }}
      >
        <View
          style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
        >
          <Text accessibilityRole="header" style={heading}>
            Garaj
          </Text>
          <Button title="Vazgeç" onPress={onExit} />
        </View>
        {car ? (
          <>
            <Text style={heading}>
              {car.name} · {car.year}
            </Text>
            <GarageImage key={id} finish={{ id: car.id, color: validColor(color) ? color : red }} />
            {car.name === 'Ford Transit' && (
              <Text style={{ color: c.muted }}>Bu aracın kasası doğrulanmadı.</Text>
            )}
            <Text
              accessibilityRole="link"
              style={{ color: c.muted }}
              onPress={() =>
                Linking.openURL(
                  meter ? 'https://carimage.dev/' : 'https://carimageryapi.com/',
                ).catch(() => {})
              }
            >
              Görsel · {meter ? 'Car Image API' : 'CarImagery'}
            </Text>
            <Button title="Başka araç seç" onPress={() => choose(undefined)} />
            <View
              style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}
            >
              {colors.map(([name, hex]) => (
                <Pressable
                  key={hex}
                  accessibilityRole="radio"
                  accessibilityLabel={name}
                  accessibilityState={{ checked: color === hex }}
                  hitSlop={3}
                  onPress={() => setColor(hex)}
                  style={{
                    padding: 4,
                    borderRadius: 24,
                    borderWidth: 2,
                    borderColor: color === hex ? c.accent : 'transparent',
                  }}
                >
                  <View
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 15,
                      backgroundColor: hex,
                      borderWidth: 1,
                      borderColor: c.muted,
                    }}
                  />
                </Pressable>
              ))}
            </View>

            <Text style={{ color: c.text }}>Özel renk · HEX</Text>
            <TextInput
              style={input}
              accessibilityLabel="Özel renk"
              autoCapitalize="none"
              autoCorrect={false}
              selectTextOnFocus
              maxLength={7}
              value={color}
              onChangeText={(v) => setColor(v.toLowerCase())}
            />
            <Text style={{ color: c.muted }}>
              {!validColor(color)
                ? 'Örnek renk kodu #225297'
                : color === red
                  ? 'Ön çapraz'
                  : 'Yaklaşık renk · Telefonda oluşturuldu'}
            </Text>
            <Button
              disabled={!validColor(color)}
              title="Görseli seç"
              onPress={() => onSave({ id: car.id, color })}
            />
          </>
        ) : choice ? (
          <>
            <Text style={heading}>
              {choice.make} {choice.model}
            </Text>
            <TextInput
              accessibilityLabel="Model yılı"
              placeholder="Model yılı"
              placeholderTextColor={c.muted}
              style={input}
              value={year}
              onChangeText={(v) => setYear(v.replace(/\D/g, ''))}
              keyboardType="number-pad"
              maxLength={4}
            />
            <Text style={{ color: c.muted }}>Bu modelde genel kasa görseli kullanılır.</Text>
            <Button
              title="Modeli seç"
              disabled={year.length !== 4 || +year < 1900 || +year > new Date().getFullYear() + 1}
              onPress={() =>
                onModel?.({
                  name: choice.make + ' ' + choice.model,
                  year: +year,
                  from: +year,
                  to: +year,
                })
              }
            />
            <Button title="Listeye dön" onPress={() => pick(undefined)} />
          </>
        ) : (
          <>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {['Global', 'KKTC'].map((label, index) => (
                <Pressable
                  key={label}
                  accessibilityRole="button"
                  accessibilityState={{ selected: kktc === (index === 1) }}
                  style={{
                    ...input,
                    flex: 1,
                    borderWidth: 1,
                    borderColor: kktc === (index === 1) ? c.text : 'transparent',
                  }}
                  onPress={() => {
                    setKktc(index === 1);
                    setLimit(20);
                  }}
                >
                  <Text style={{ textAlign: 'center', color: c.text, fontWeight: '600' }}>
                    {label}
                  </Text>
                </Pressable>
              ))}
            </View>
            <Text style={{ color: c.muted }}>{results.length} araç · Araç görselleri</Text>
            <TextInput
              accessibilityLabel="Araç ara"
              placeholder="Marka, model veya yıl"
              placeholderTextColor={c.muted}
              style={input}
              value={query}
              autoCorrect={false}
              clearButtonMode="always"
              onChangeText={(v) => {
                setQuery(v);
                setLimit(20);
              }}
            />
            {!results.length && !models.length && (
              <Text style={{ color: c.muted }}>Bu aramayla eşleşen araç yok.</Text>
            )}
            {results.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 10 }}
                onPress={() => {
                  if (item.choice) {
                    pick(item.choice);
                    setYear(item.choice.year ?? '');
                    return;
                  }
                  let value: string | null;
                  try {
                    value = storage.getItemSync(colorKey(item.id));
                  } catch {
                    value = null;
                  }
                  setColor(
                    item.id === initial?.id
                      ? initial.color
                      : value && validColor(value)
                        ? value
                        : red,
                  );
                  choose(item.id);
                }}
              >
                <Text style={{ flex: 1, color: c.text, fontSize: 17 }}>{item.name}</Text>
                <Text style={{ color: c.muted }}>{item.year ?? 'Yıl seç ›'}</Text>
              </Pressable>
            ))}
            {!!models.length && (
              <>
                <Text style={{ color: c.muted, fontWeight: '600' }}>
                  Diğer modeller · {models.length}
                </Text>
                <Text style={{ color: c.muted }}>Bu modellerde genel kasa görseli kullanılır.</Text>
                {models.slice(0, limit).map((m) => (
                  <Pressable
                    accessibilityRole="button"
                    key={m.name}
                    onPress={() => onModel?.(m)}
                    style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 }}
                  >
                    <Text style={{ flex: 1, color: c.text, fontSize: 16 }}>{m.name}</Text>
                    <Text style={{ color: c.muted }}>{m.year ?? 'Seç'} ›</Text>
                  </Pressable>
                ))}
                {limit < models.length && (
                  <Button title="Daha fazla göster" onPress={() => setLimit(limit + 30)} />
                )}
              </>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
