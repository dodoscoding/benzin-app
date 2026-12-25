import { useState, useEffect } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  NativeModules,
  Pressable,
  SafeAreaView,
  View,
} from 'react-native';
import { browse, type ModelChoice } from './browse';
import { VehiclePicker } from './VehiclePicker';
import { ImageError } from './dynamic';
import storage from 'expo-sqlite/kv-store';
import { Button, ErrorText, Field, Page, Panel, Txt, s, useTheme } from '../screens/ui';
import { findCar, loadBase, paint, readFinish, red, validColor, type Finish } from './garage';

import { audioRoute, photoKey, selection as selectedKey } from '../vehicle';
import { publish } from '../widget/publish';
const colorKey = (id: string) => 'garage.v1.color.' + id;
const cacheKey = 'garage.v1.base';
export function savedFinish() {
  try {
    return readFinish(storage.getItemSync(selectedKey));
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
export function GarageImage({ finish }: { finish: Finish }) {
  return <Photo key={finish.id} finish={finish} />;
}

function Photo({ finish, explicit = false }: { finish: Finish; explicit?: boolean }) {
  const [needsChoice, setNeedsChoice] = useState(false);
  const { id, color } = finish;
  const [base, setBase] = useState<{ id: string; png: string }>();
  const [image, setImage] = useState<{ id: string; color: string; uri: string }>();
  const [failed, fail] = useState('');
  const fallback = 'Görsel yüklenemedi.';
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(() => controller.abort(), id.startsWith('api:') ? 90000 : 15000);
    async function run() {
      if (!retry) {
        const value = await storage.getItemAsync(cacheKey).catch(() => null);
        if (value?.startsWith(id + ':')) {
          if (active) setBase({ id, png: value.slice(id.length + 1) });
          return;
        }
      }
      const png = await loadBase(id, root(), controller.signal, explicit || retry > 0);
      if (!png) {
        if (active) setNeedsChoice(true);
        return;
      }
      if (active) setBase({ id, png });
    }
    run()
      .catch((e) => {
        if (active) fail(e instanceof ImageError ? e.message : fallback);
      })
      .finally(() => clearTimeout(timer));
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [id, retry, explicit]);
  useEffect(() => {
    if (base?.id !== id) return;
    const timer = setTimeout(() => {
      try {
        const png = paint(base.png, color);
        const key = photoKey({ id, color });
        audioRoute
          .photo(key, png)
          .then((uri) => {
            if (uri && storage.getItemSync(key) !== uri) {
              storage.setItemSync(key, uri);
              publish();
            }
          })
          .catch(console.warn);
        setImage({ id, color, uri: 'data:image/png;base64,' + png });
        fail('');
      } catch {
        fail(fallback);
      }
    }, 60);
    return () => clearTimeout(timer);
  }, [base, id, color]);
  useEffect(() => {
    if (base && image?.id === base.id)
      void storage.setItemAsync(cacheKey, base.id + ':' + base.png).catch(() => {});
  }, [base, image?.id]);
  if (needsChoice)
    return (
      <Button
        secondary
        title="CarImagery ile tek açı yükle (ücretsiz kota)"
        onPress={() => {
          setNeedsChoice(false);
          setRetry((n) => n + 1);
        }}
      />
    );
  if (failed)
    return (
      <Button
        secondary
        title={failed + ' Tekrar dene'}
        onPress={() => {
          fail('');
          setBase(undefined);
          setRetry((n) => n + 1);
        }}
      />
    );
  if (image?.id !== id || image.color !== color)
    return (
      <View style={{ minHeight: 160, justifyContent: 'center', gap: 12 }}>
        <ActivityIndicator />
        {!base && id.startsWith('api:') && <Txt kind="small">Araç görseli hazırlanıyor…</Txt>}
      </View>
    );
  return (
    <Image
      accessibilityLabel={findCar(id)?.name}
      source={{ uri: image.uri }}
      resizeMode="contain"
      style={{ width: '100%', aspectRatio: 1.5, maxHeight: 230 }}
      onError={() => fail(fallback)}
    />
  );
}

export function Garage({
  initial,
  onExit,
  onSave,
  temporary = false,
}: {
  temporary?: boolean;
  initial?: Finish;
  onExit: () => void;
  onSave: (choice: Finish) => void;
}) {
  const c = useTheme();
  const [query, setQuery] = useState('');
  const [id, choose] = useState(initial?.id);
  const [color, setColor] = useState<string>(initial?.color ?? red);
  const [error, setError] = useState('');
  const car = findCar(id);
  const meter = car && 'provider' in car && car.provider === 'Meter';
  const [kktcOnly, setKktcOnly] = useState(false);
  const results = browse(query, kktcOnly);
  const [custom, setCustom] = useState<ModelChoice | true>();
  const [explicitId, setExplicitId] = useState<string>();
  function select(nextId: string) {
    setExplicitId(nextId);
    let value: string | null = null;
    try {
      value = storage.getItemSync(colorKey(nextId));
    } catch {
      value = null;
    }
    setColor(value && validColor(value) ? value : red);
    choose(nextId);
    setError('');
  }
  function save() {
    if (!car || !validColor(color)) return;
    const finish = { id: car.id, color };
    if (temporary) return onSave(finish);
    try {
      storage.setItemSync(colorKey(car.id), color);
      storage.setItemSync(selectedKey, JSON.stringify(finish));
    } catch {
      return setError('Araç kaydedilemedi. Tekrar dene.');
    }
    onSave(finish);
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <Page
        key={id ?? 'list'}
        title="Garaj"
        back={car ? () => choose(undefined) : custom ? () => setCustom(undefined) : onExit}
      >
        {car ? (
          <>
            <Txt kind="heading">
              {car.name} · {car.year}
            </Txt>
            <Photo
              key={id}
              explicit={explicitId === id}
              finish={{ id: car.id, color: validColor(color) ? color : red }}
            />
            {car.name === 'Ford Transit' && (
              <Txt color={c.muted}>Bu aracın kasası doğrulanmadı.</Txt>
            )}
            <Button secondary title="Başka araç seç" onPress={() => choose(undefined)} />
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
            <Field
              label="Özel renk · HEX"
              autoCapitalize="none"
              autoCorrect={false}
              selectTextOnFocus
              maxLength={7}
              value={color}
              onChangeText={(v) => setColor(v.toLowerCase())}
            />
            <Txt kind="small" color={c.muted}>
              {!validColor(color)
                ? 'Örnek renk kodu #225297'
                : color === red
                  ? 'Ön çapraz'
                  : 'Yaklaşık renk · Telefonda oluşturuldu'}
            </Txt>
            <Txt
              kind="small"
              color={c.accent}
              accessibilityRole="link"
              onPress={() =>
                Linking.openURL(
                  meter ? 'https://carimage.dev/' : 'https://carimageryapi.com/',
                ).catch(() => setError('Bağlantı açılamadı.'))
              }
            >
              Görsel · {meter ? 'Car Image API' : 'CarImagery'}
            </Txt>
            <ErrorText message={error} />
            {validColor(color) && <Button title="Aracı kaydet" onPress={save} />}
          </>
        ) : custom ? (
          <VehiclePicker
            initial={custom === true ? undefined : custom}
            query={query}
            select={select}
          />
        ) : (
          <>
            <Button title="Marka, model ve yıl seç" onPress={() => setCustom(true)} />
            <Field
              label="Araç ara"
              placeholder="Marka, model veya yıl"
              value={query}
              onChangeText={setQuery}
            />
            <View style={s.row}>
              {['Global', 'KKTC'].map((label, index) => {
                const selected = kktcOnly === (index === 1);
                return (
                  <Pressable
                    key={label}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setKktcOnly(index === 1)}
                    style={[s.flex, s.button, { backgroundColor: selected ? c.primary : c.panel }]}
                  >
                    <Txt kind="button" color={selected ? c.onPrimary : c.text}>
                      {label}
                    </Txt>
                  </Pressable>
                );
              })}
            </View>
            <Txt kind="small" color={c.muted}>
              {kktcOnly ? 'KKTC seçkisi' : 'Global seçki'} · {results.length} araç
            </Txt>
            <Panel>
              {!results.length && (
                <Button
                  secondary
                  title="Diğer modeller ve yıllarda ara"
                  onPress={() => setCustom(true)}
                />
              )}
              {results.map((item) => (
                <Pressable
                  accessibilityRole="button"
                  key={item.id}
                  style={[s.between, { minHeight: 44 }]}
                  onPress={() => (item.choice ? setCustom(item.choice) : select(item.id))}
                >
                  <Txt style={s.flex} kind="button">
                    {item.name}
                  </Txt>
                  <Txt color={item.choice ? c.accent : c.muted}>
                    {item.year ?? (item.choice?.year ? item.choice.year + ' ›' : 'Yıl seç ›')}
                  </Txt>
                </Pressable>
              ))}
            </Panel>
          </>
        )}
      </Page>
    </SafeAreaView>
  );
}
