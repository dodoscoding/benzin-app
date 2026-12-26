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
  useWindowDimensions,
  Pressable,
  SafeAreaView,
  View,
} from 'react-native';
import storage from 'expo-sqlite/kv-store';
import { useColors } from '../screens/colors';
import type { Road } from '../screens/scenes';
import { isMirrored, usualStance, type Stance } from '../screens/stance';
import { STANDING_HEIGHT, StandingCar } from '../screens/StandingCar';
import { findCar, paint, readFinish, readStance, red, validColor, type Finish } from './garage';

import { addWheels, loadPhoto, mainPhoto } from './mainPhoto';
import type { MovingParts } from './movingParts';
import { browse, type ModelChoice } from './browse';
import { searchModels, type Model } from './models';
import { changed } from '../db/changes';
import { setArtwork } from '../widget/artwork';

import { fleet } from '../db/fleet';
import { cacheKey, colorKey, selectedKey } from './garageStore';
const recent = new Map<string, string>();
type Photo = Finish & { uri: string; stance?: Stance };
type SavedPhoto = { uri: string; stance: Stance; wheels?: MovingParts['wheels'] | null };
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
/**
 * The saved car's photo in its finish, for a place that shows something else until it is there:
 * undefined while it loads, 'painting' while the loaded source is worked on (which ends with a photo
 * or null), and null when there is none or it can't be loaded.
 */
export function useSavedPhoto(finish?: Finish) {
  const { id, color } = finish ?? {};
  const [photo, setPhoto] = useState<SavedPhoto | 'painting' | null>();
  useEffect(() => {
    if (!id || !color) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    let painting: ReturnType<typeof setTimeout> | undefined;
    let left = false;
    // Painting and finding wheels take the JS thread, so the screen is drawn first.
    const work = (make: () => SavedPhoto | undefined) => {
      setPhoto('painting');
      painting = setTimeout(() => {
        try {
          setPhoto(make() ?? null);
        } catch (e) {
          console.error('Car photo not painted', e);
          setPhoto(null);
        }
      }, 60);
    };
    loadPhoto(id, {
      savedColor: color,
      root: root(),
      signal: controller.signal,
      retry: false,
      wheels: true,
    })
      .then((loaded) => {
        if (controller.signal.aborted) return;
        if ('uri' in loaded) {
          const { source, ...saved } = loaded;
          if (!source) return setPhoto(saved);
          return work(() => addWheels(saved, source));
        }
        work(() => {
          // The car form has usually just painted it.
          const uri = recent.get(id + ':' + color);
          const painted = mainPhoto({ id, color }, loaded.png, {
            opening: false,
            wheels: true,
            uri,
          });
          if (painted) recent.set(id + ':' + color, painted.uri);
          return painted;
        });
      })
      .catch((e) => {
        if (left) return;
        console.error('Car photo not loaded', e);
        setPhoto(null);
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      left = true;
      controller.abort();
      clearTimeout(timeout);
      clearTimeout(painting);
    };
  }, [id, color]);
  return id && color ? photo : null;
}

// The opening measures the tank below this slot before the photo is ready.
const plainPhoto = { width: '100%', aspectRatio: 1.5, maxHeight: 230 } as const;

export function GarageImage({
  finish,
  savedCar = false,
  opening = false,
  road,
  onMirrored,
}: {
  finish: Finish;
  /** The saved car on the main screen supplies the widget and the next opening. */
  savedCar?: boolean;
  opening?: boolean;
  /** The road it stands on, as wide as the screen. Without one there is only the picture. */
  road?: Road;
  /** Tells whether the car faces the other way than in most photos. */
  onMirrored?: (mirrored: boolean) => void;
}) {
  const { width } = useWindowDimensions();
  const { id, color } = finish;
  const renderedKey = id + ':' + color;
  const [base, setBase] = useState<{ id: string; png: string; cached: boolean }>();
  const [image, setImage] = useState<Photo | undefined>(() => {
    const uri = recent.get(renderedKey);
    return uri ? { id, color, uri } : undefined;
  });
  useEffect(() => {
    if (image?.id !== id || image.color !== color) return;
    recent.set(id + ':' + color, image.uri);
    if (recent.size > 5) recent.delete(recent.keys().next().value!);
    if (savedCar) setArtwork({ id, color }, image.uri);
  }, [image, savedCar, id, color]);
  const [failed, fail] = useState(false);
  const [retry, setRetry] = useState(0);
  const savedColor = savedCar ? color : undefined;
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    const timer = setTimeout(() => controller.abort(), 15000);
    loadPhoto(id, { savedColor, root: root(), signal: controller.signal, retry: !!retry })
      .then((photo) => {
        if (!active) return;
        if ('uri' in photo) setImage(photo);
        else setBase(photo);
      })
      .catch(() => {
        if (active) fail(true);
      })
      .finally(() => clearTimeout(timer));
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [id, retry, savedColor]);
  const ready = savedCar && image?.id === id && image.color === color && !!image.stance;
  useEffect(() => {
    if (ready || base?.id !== id) return;
    const timer = setTimeout(() => {
      try {
        const photo = savedCar
          ? mainPhoto({ id, color }, base.png, { opening })
          : {
              uri: 'data:image/png;base64,' + paint(base.png, color),
              stance: road ? (readStance(base.png) ?? usualStance) : undefined,
            };
        if (!photo) return;
        setImage({ id, color, ...photo });
        fail(false);
      } catch {
        fail(true);
      }
    }, 60);
    return () => clearTimeout(timer);
  }, [base, id, color, savedCar, road, opening, ready]);
  const stance = image?.stance;
  useEffect(() => {
    if (road && image && stance) onMirrored?.(isMirrored(stance));
  }, [road, image, stance, onMirrored]);
  useEffect(() => {
    if (base && !base.cached && image?.id === base.id)
      void storage.setItemAsync(cacheKey + '.' + base.id, base.id + ':' + base.png).catch(() => {});
  }, [base, image?.id]);
  if (failed)
    return (
      <Button
        title="Görsel yüklenemedi · Tekrar dene"
        onPress={() => {
          fail(false);
          setBase(undefined);
          setImage(undefined);
          setRetry((n) => n + 1);
        }}
      />
    );
  if (image?.id !== id || image.color !== color)
    return <ActivityIndicator style={road ? { height: STANDING_HEIGHT } : plainPhoto} />;
  if (road)
    return (
      <StandingCar
        source={{ uri: image.uri }}
        label={findCar(id)?.name}
        stance={stance ?? usualStance}
        width={width}
        ratio={2 / 3}
        road={road}
        onError={() => fail(true)}
      />
    );
  return (
    <Image
      accessibilityLabel={findCar(id)?.name}
      source={{ uri: image.uri }}
      resizeMode="contain"
      style={plainPhoto}
      onError={() => fail(true)}
    />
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
