import { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import type { FoundPlace } from '../../modules/place-search';
import { t } from '../i18n';
import { canSearch, searchPlaces } from '../places/search';
import { useColors, useDark } from '../screens/colors';
import { Icon } from '../screens/MainScreen';
import { placeName } from '../screens/places';
import { pressed, Txt } from '../screens/tripParts';
import { distanceKm, type Position } from '../tracking/trip';
import { distanceText, findSpots } from './around';
import type { Spot } from './spots';

type Asked = { state: 'no' | 'busy' | 'failed' } | { state: 'done'; found: FoundPlace[] };

/** Looks through the lists of the app while the driver types, and at Apple only when asked to. */
export function SearchSpots({
  spots,
  at,
  measured,
  titleOf,
  iconOf,
  onPick,
  close,
}: {
  spots: readonly Spot[];
  at: Position;
  /** Whether `at` is where the driver is, so that distances from it mean something. */
  measured: boolean;
  titleOf: (spot: Spot) => string;
  iconOf: (spot: Spot) => Parameters<typeof Icon>[0]['name'];
  onPick: (spot: Spot) => void;
  close: () => void;
}) {
  const c = useColors();
  const dark = useDark();
  const [text, setText] = useState('');
  const [asked, setAsked] = useState<Asked>({ state: 'no' });
  const asks = useRef(0);
  const found = useMemo(() => findSpots(text, spots, at), [text, spots, at]);

  async function askApple() {
    if (!text.trim() || !canSearch) return;
    const mine = ++asks.current;
    setAsked({ state: 'busy' });
    try {
      const places = await searchPlaces(text, at);
      if (mine === asks.current) setAsked({ state: 'done', found: places });
    } catch (error) {
      console.warn('Place search failed', error);
      if (mine === asks.current) setAsked({ state: 'failed' });
    }
  }
  const row = (spot: Spot, below: (string | null | false)[]) => (
    <Pressable
      key={spot.id}
      accessibilityRole="button"
      onPress={() => onPick(spot)}
      style={(p) => [s.row, { borderBottomColor: c.line }, pressed(p)]}
    >
      <Icon name={iconOf(spot)} color={c.muted} size={20} />
      <View style={s.flex}>
        <Txt color={c.text} numberOfLines={1}>
          {titleOf(spot)}
        </Txt>
        <Txt kind="small" color={c.muted} numberOfLines={1}>
          {below.filter(Boolean).join(' · ')}
        </Txt>
      </View>
    </Pressable>
  );
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: c.bg }]}>
      <SafeAreaView style={s.flex}>
        <View style={s.head}>
          <View style={[s.field, { backgroundColor: c.panel }]}>
            <Icon name="search" color={c.muted} size={20} />
            <TextInput
              autoFocus
              keyboardAppearance={dark ? 'dark' : 'light'}
              accessibilityLabel={t('Benzinlik, tamirci veya yer ara')}
              value={text}
              onChangeText={(typed) => {
                asks.current++;
                setText(typed);
                setAsked({ state: 'no' });
              }}
              placeholder={t('Benzinlik, tamirci veya yer ara')}
              placeholderTextColor={c.muted}
              returnKeyType="search"
              autoCorrect={false}
              onSubmitEditing={() => void askApple()}
              style={[s.typed, { color: c.text }]}
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Kapat')}
            onPress={close}
            style={(p) => [s.round, { backgroundColor: c.panel }, pressed(p)]}
          >
            <Icon name="close" color={c.text} size={20} />
          </Pressable>
        </View>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={s.list}
        >
          {found.map(({ spot, km }) => row(spot, [placeName(spot), measured && distanceText(km)]))}
          {asked.state === 'done' &&
            asked.found.map(({ name, address, latitude, longitude }) =>
              row(
                {
                  id: `found:${latitude}:${longitude}`,
                  kind: 'own',
                  name,
                  latitude,
                  longitude,
                },
                [address, measured && distanceText(distanceKm(at, { latitude, longitude }))],
              ),
            )}
          {asked.state === 'busy' && <ActivityIndicator color={c.muted} style={s.busy} />}
          {asked.state === 'failed' && (
            <Txt color={c.text}>{t('Arama yapılamadı. İnternetini kontrol edip tekrar dene.')}</Txt>
          )}
          {asked.state === 'done' && !asked.found.length && !found.length && (
            <Txt color={c.text}>{t('Bulunamadı.')}</Txt>
          )}
          {canSearch && !!text.trim() && asked.state === 'no' && (
            <View style={s.apple}>
              <Pressable
                accessibilityRole="button"
                onPress={() => void askApple()}
                style={(p) => [s.ask, { backgroundColor: c.panel }, pressed(p)]}
              >
                <Txt kind="button" color={c.accent}>
                  {t('Adreslerde ve diğer yerlerde ara')}
                </Txt>
              </Pressable>
              <Txt kind="small" color={c.muted}>
                {t('Aradığın metin Apple’a gönderilir.')}
              </Txt>
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  field: {
    flex: 1,
    minHeight: 48,
    borderRadius: 24,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  typed: { flex: 1, fontSize: 16, paddingVertical: 10 },
  round: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { padding: 16, paddingBottom: 40 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  busy: { marginTop: 20 },
  apple: { gap: 8, marginTop: 20 },
  ask: { minHeight: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
