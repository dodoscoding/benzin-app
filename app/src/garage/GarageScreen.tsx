import { useState, useEffect, useEffectEvent, useMemo, type ReactNode } from 'react';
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
  type ImageStyle,
  Pressable,
  SafeAreaView,
  View,
} from 'react-native';
import storage from 'expo-sqlite/kv-store';
import { useColors } from '../screens/colors';
import type { Road } from '../screens/scenes';
import { isMirrored, usualStance, type Stance } from '../screens/stance';
import { STANDING_HEIGHT, StandingCar } from '../screens/StandingCar';
import { findCar, readFinish, red, validColor, type Finish } from './garage';

import { ColourPicker } from './ColourPicker';
import { ColourRow } from './ColourRow';
import { loadPhoto, mainPhoto, preparePhoto, preparingPhoto } from './mainPhoto';
import type { MovingParts } from './movingParts';
import { paintPhoto } from './paintPhoto';
import { browse, type ModelChoice } from './browse';
import { searchModels, type Model } from './models';
import { changed } from '../db/changes';
import { setArtwork } from '../widget/artwork';

import { fleet } from '../db/fleet';
import { cacheKey, colorKey, selectedKey } from './garageStore';
import { t } from '../i18n';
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
    let left = false;
    // Leaving stops only the listening: others may be waiting for the same photo.
    prepare({ id, color }, () => {
      if (!left) setPhoto('painting');
    })
      .then((ready) => {
        if (!left) setPhoto(ready ?? null);
      })
      .catch((e) => {
        if (left) return;
        console.error('Car photo not ready', e);
        setPhoto(null);
      });
    return () => {
      left = true;
    };
  }, [id, color]);
  return id && color ? photo : null;
}

/** Has the saved car's photo painted once and keeps it for the screens that show it next. */
async function prepare(finish: Finish, onWork?: () => void) {
  const key = finish.id + ':' + finish.color;
  // The car form has usually just painted it.
  const ready = await preparePhoto(finish, root(), {
    uri: recent.get(key),
    // A slow download may end after the car, its colour or all data is gone.
    wanted: () => {
      const saved = savedFinish();
      return saved?.id === finish.id && saved.color === finish.color;
    },
    onWork,
  });
  if (ready) recent.set(key, ready.uri);
  return ready;
}

/**
 * Has the saved car's photo ready before the main screen asks for it. Nothing waits for it: when it
 * fails, the main screen loads the photo itself.
 */
export function storePhoto(finish: Finish) {
  prepare(finish)
    .then((ready) => {
      // Not for a car whose picture was changed meanwhile.
      if (ready && savedFinish()?.id === finish.id) setArtwork(finish, ready.uri);
    })
    .catch((e) => console.error('Car photo not ready', e));
}

// The opening measures the tank below this slot before the photo is ready.
const plainPhoto = { width: '100%', aspectRatio: 1.5, maxHeight: 230 } as const;

export function GarageImage({
  finish,
  savedCar = false,
  opening = false,
  road,
  onMirrored,
  style,
  fallback,
  onFailed,
  onShown,
}: {
  finish: Finish;
  /** The size of a picture that stands on no road. */
  style?: ImageStyle;
  /** Takes the place of a photo that can't be loaded. Without it there is a button to try again. */
  fallback?: ReactNode;
  onFailed?: () => void;
  onShown?: () => void;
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
    const load = () =>
      loadPhoto(id, { savedColor, root: root(), signal: controller.signal, retry: !!retry });
    // The saved car's photo may be on its way already, and is painted only once.
    const coming = !retry && savedColor ? preparingPhoto({ id, color: savedColor }) : undefined;
    (coming
      ? coming.then(
          (ready) => (ready ? { id, color: savedColor!, ...ready } : load()),
          load,
        )
      : load()
    )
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
    let left = false;
    const show = async () => {
      if (savedCar) return mainPhoto({ id, color }, base.png, { opening, wanted: () => !left });
      const { png, stance } = await paintPhoto(base.png, color);
      return { uri: 'data:image/png;base64,' + png, stance };
    };
    const timer = setTimeout(() => {
      show()
        .then((photo) => {
          // Another car or colour may have been chosen while this one was painted.
          if (left || !photo) return;
          setImage({ id, color, ...photo });
          fail(false);
        })
        .catch(() => {
          if (!left) fail(true);
        });
    }, 60);
    return () => {
      left = true;
      clearTimeout(timer);
    };
  }, [base, id, color, savedCar, road, opening, ready]);
  const report = useEffectEvent(() => onFailed?.());
  useEffect(() => {
    if (failed) report();
  }, [failed]);
  const shown = useEffectEvent(() => onShown?.());
  useEffect(() => {
    if (image?.id === id) shown();
  }, [image, id]);
  const stance = image?.stance;
  useEffect(() => {
    if (road && image && stance) onMirrored?.(isMirrored(stance));
  }, [road, image, stance, onMirrored]);
  useEffect(() => {
    if (base && !base.cached && image?.id === base.id)
      void storage.setItemAsync(cacheKey + '.' + base.id, base.id + ':' + base.png).catch(() => {});
  }, [base, image?.id]);
  if (failed && fallback !== undefined) return <>{fallback}</>;
  if (failed)
    return (
      <Button
        title={t('Görsel yüklenemedi · Tekrar dene')}
        onPress={() => {
          fail(false);
          setBase(undefined);
          setImage(undefined);
          setRetry((n) => n + 1);
        }}
      />
    );
  // The previous colour stays while the new one is painted.
  if (image?.id !== id)
    return <ActivityIndicator style={road ? { height: STANDING_HEIGHT } : [plainPhoto, style]} />;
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
      style={[plainPhoto, style]}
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
  const [picking, setPicking] = useState(false);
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
            {t('Garaj')}
          </Text>
          <Button title={t('Vazgeç')} onPress={onExit} />
        </View>
        {car ? (
          <>
            <Text style={heading}>
              {car.name} · {car.year}
            </Text>
            <GarageImage key={id} finish={{ id: car.id, color }} />
            {car.name === 'Ford Transit' && (
              <Text style={{ color: c.muted }}>{t('Bu aracın kasası doğrulanmadı.')}</Text>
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
              {t('Görsel · {source}', { source: meter ? 'Car Image API' : 'CarImagery' })}
            </Text>
            <Button title={t('Başka araç seç')} onPress={() => choose(undefined)} />
            <ColourRow color={color} onChange={setColor} onOther={() => setPicking(true)} />
            {picking && (
              <ColourPicker
                color={color}
                car={(painted) => (
                  <GarageImage key={car.id} finish={{ id: car.id, color: painted }} />
                )}
                onCancel={() => setPicking(false)}
                onDone={(chosen) => {
                  setColor(chosen);
                  setPicking(false);
                }}
              />
            )}
            <Text style={{ color: c.muted }}>
              {color === red ? t('Ön çapraz') : t('Yaklaşık renk · Telefonda oluşturuldu')}
            </Text>
            <Button title={t('Görseli seç')} onPress={() => onSave({ id: car.id, color })} />
          </>
        ) : choice ? (
          <>
            <Text style={heading}>
              {choice.make} {choice.model}
            </Text>
            <TextInput
              accessibilityLabel={t('Model yılı')}
              placeholder={t('Model yılı')}
              placeholderTextColor={c.muted}
              style={input}
              value={year}
              onChangeText={(v) => setYear(v.replace(/\D/g, ''))}
              keyboardType="number-pad"
              maxLength={4}
            />
            <Text style={{ color: c.muted }}>{t('Bu modelde genel kasa görseli kullanılır.')}</Text>
            <Button
              title={t('Modeli seç')}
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
            <Button title={t('Listeye dön')} onPress={() => pick(undefined)} />
          </>
        ) : (
          <>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              {['Global', t('KKTC')].map((label, index) => (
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
            <Text style={{ color: c.muted }}>
              {t('{n} araç · Araç görselleri', { n: results.length })}
            </Text>
            <TextInput
              accessibilityLabel={t('Araç ara')}
              placeholder={t('Marka, model veya yıl')}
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
              <Text style={{ color: c.muted }}>{t('Bu aramayla eşleşen araç yok.')}</Text>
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
                <Text style={{ color: c.muted }}>{item.year ?? t('Yıl seç ›')}</Text>
              </Pressable>
            ))}
            {!!models.length && (
              <>
                <Text style={{ color: c.muted, fontWeight: '600' }}>
                  {t('Diğer modeller · {count}', { count: models.length })}
                </Text>
                <Text style={{ color: c.muted }}>
                  {t('Bu modellerde genel kasa görseli kullanılır.')}
                </Text>
                {models.slice(0, limit).map((m) => (
                  <Pressable
                    accessibilityRole="button"
                    key={m.name}
                    onPress={() => onModel?.(m)}
                    style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 }}
                  >
                    <Text style={{ flex: 1, color: c.text, fontSize: 16 }}>{m.name}</Text>
                    <Text style={{ color: c.muted }}>{m.year ?? t('Seç')} ›</Text>
                  </Pressable>
                ))}
                {limit < models.length && (
                  <Button title={t('Daha fazla göster')} onPress={() => setLimit(limit + 30)} />
                )}
              </>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
