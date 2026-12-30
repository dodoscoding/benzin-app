import { useMemo, useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import MapView from 'react-native-maps';
import type { FoundPlace } from '../../modules/place-search';
import { refused, selected } from '../haptics';
import { t } from '../i18n';
import { PopupHost } from '../popup/PopupHost';
import {
  notSaved,
  placeDeleted,
  placeNotDeleted,
  placeSaved,
  positionNotFound,
  positionRough,
} from '../popup/results';
import { useColors, useDark } from '../screens/colors';
import { Icon } from '../screens/MainScreen';
import { placeName } from '../screens/places';
import { Pin, PIN_HEIGHT, pressed, Txt } from '../screens/tripParts';
import { clock, dayName } from '../screens/trips';
import { exactPlace } from '../tracking/tracker';
import type { Position } from '../tracking/trip';
import { around, firstArea, isTooFar, movesHome, wasMoved, type OpenPlace } from './editor';
import { iconName, nameOf } from './names';
import { OWN_ICONS, ownIcon, placeIcon, type OwnIcon } from './placeIcon';
import { canSearch, searchPlaces } from './search';
import { refusePlace, removePlace, savedPlaces, savePlace } from './store';
import { question } from './tiles';
import type { PlaceKind } from './visits';

const KINDS: readonly PlaceKind[] = ['home', 'work', 'school', 'station', 'other'];
/** A position that may be off by more than this is said to be rough. */
const ROUGH_M = 100;

type Search =
  { state: 'none' | 'busy' } | { state: 'failed' } | { state: 'done'; found: FoundPlace[] };

function Chip({ on, choose, children }: { on: boolean; choose: () => void; children: ReactNode }) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: on }}
      onPress={() => {
        selected();
        choose();
      }}
      style={(p) => [s.chip, { backgroundColor: on ? c.accent : c.panel }, pressed(p)]}
    >
      {children}
    </Pressable>
  );
}

/** A page with one place: where it is, what it is, and what can be done with it. */
export function PlaceEditor({ open, close }: { open: OpenPlace; close: () => void }) {
  const c = useColors();
  const dark = useDark();
  const mapHeight = Math.max(210, Math.round(useWindowDimensions().height * 0.34));
  const changing = open.how === 'change' ? open.place : undefined;
  const map = useRef<MapView>(null);
  const first = useMemo(() => firstArea(open), [open]);
  // Always what is under the pin, so what is saved is what the driver sees.
  const [area, setArea] = useState(first);
  const [spot, setSpot] = useState<Position>(first);
  const [satellite, setSatellite] = useState(false);
  const [locating, setLocating] = useState(false);
  const [saved] = useState(savedPlaces);
  const [kind, chooseKind] = useState<PlaceKind | null>(
    changing ? changing.kind : open.how === 'confirm' ? open.place.guess : null,
  );
  const [name, setName] = useState(changing?.name ?? '');
  const [icon, chooseIcon] = useState<OwnIcon>(ownIcon(changing?.icon));
  const [nameless, setNameless] = useState(false);
  const [text, setText] = useState('');
  const [search, setSearch] = useState<Search>({ state: 'none' });
  const searches = useRef(0);

  const tooFar = isTooFar(area);
  const ready = !!kind && !tooFar;
  const title = changing
    ? nameOf(changing)
    : open.how === 'confirm'
      ? question(open.place.guess)
      : t('Yer ekle');
  const about = [
    tooFar ? null : placeName(spot),
    open.how !== 'add' && t('Buraya {n} kez park ettin.', { n: open.place.visits }),
  ].filter(Boolean);

  function go(to: Position) {
    setSpot(to);
    setArea(around(to));
    map.current?.animateToRegion(around(to), 350);
  }
  function endSearch() {
    searches.current++;
    setText('');
    setSearch({ state: 'none' });
    Keyboard.dismiss();
  }
  async function find() {
    if (!text.trim()) return;
    const mine = ++searches.current;
    setSearch({ state: 'busy' });
    try {
      const found = await searchPlaces(text, spot);
      if (mine === searches.current) setSearch({ state: 'done', found });
    } catch (error) {
      console.warn('Place search failed', error);
      if (mine === searches.current) setSearch({ state: 'failed' });
    }
  }
  async function here() {
    setLocating(true);
    try {
      const at = await exactPlace();
      if (!at) positionNotFound(true);
      else {
        selected();
        go(at);
        if (at.accuracy > ROUGH_M) positionRough();
      }
    } catch (error) {
      console.warn('Position not found', error);
      positionNotFound(false);
    }
    setLocating(false);
  }
  function save() {
    if (!kind || tooFar) return;
    try {
      if (!savePlace(spot, kind, name, { replaces: changing?.id, icon })) {
        refused();
        setNameless(true);
        return;
      }
    } catch (error) {
      console.error('Place not saved', error);
      return notSaved();
    }
    placeSaved();
    close();
  }
  function drop() {
    if (open.how === 'add') return;
    try {
      if (changing) removePlace(changing.id);
      else refusePlace(open.place);
    } catch (error) {
      console.error('Place not removed', error);
      return changing ? placeNotDeleted() : notSaved();
    }
    if (changing) placeDeleted();
    close();
  }

  const note = (text: string, color = c.muted) => (
    <Txt kind="small" color={color}>
      {text}
    </Txt>
  );

  return (
    <Modal animationType="slide" onRequestClose={close}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
        <View style={s.head}>
          <View style={s.flex}>
            <Txt kind="heading" color={c.text} accessibilityRole="header">
              {title}
            </Txt>
            {about.length > 0 && note(about.join(' · '))}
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
        {canSearch && (
          <View style={s.search}>
            <View style={[s.field, { backgroundColor: c.panel }]}>
              <Icon name="search" color={c.muted} size={20} />
              <TextInput
                accessibilityLabel={t('Adres veya yer ara')}
                value={text}
                onChangeText={(typed) => {
                  searches.current++;
                  setText(typed);
                  setSearch({ state: 'none' });
                }}
                placeholder={t('Adres veya yer ara')}
                placeholderTextColor={c.muted}
                returnKeyType="search"
                autoCorrect={false}
                onSubmitEditing={() => void find()}
                style={[s.typed, { color: c.text }]}
              />
              {search.state === 'busy' ? (
                <ActivityIndicator color={c.muted} />
              ) : (
                !!text && (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('Aramayı temizle')}
                    hitSlop={12}
                    onPress={endSearch}
                  >
                    <Icon name="close" color={c.muted} size={18} />
                  </Pressable>
                )
              )}
            </View>
            {note(t('Aradığın metin Apple’a gönderilir.'))}
          </View>
        )}
        <View style={s.flex}>
          <View style={[s.map, { height: mapHeight }]}>
            <MapView
              ref={map}
              // Apple's, always: Google would be told which streets the driver calls home.
              style={StyleSheet.absoluteFill}
              initialRegion={first}
              onMapReady={() => map.current?.animateToRegion(area, 0)}
              onRegionChangeComplete={(seen) => {
                setArea(seen);
                if (wasMoved(spot, seen))
                  setSpot({
                    latitude: seen.latitude,
                    longitude: seen.longitude,
                  });
              }}
              mapType={satellite ? 'hybrid' : 'standard'}
              userInterfaceStyle={dark ? 'dark' : 'light'}
              rotateEnabled={false}
              pitchEnabled={false}
              accessibilityLabel={t('Haritayı kaydır, iğne yerin üstüne gelsin.')}
            />
            <View pointerEvents="none" style={s.middle}>
              <View style={s.pin}>
                <Pin />
              </View>
            </View>
            <View pointerEvents="none" style={s.hint}>
              <View style={[s.pill, { backgroundColor: c.panel }]}>
                <Txt kind="small" color={tooFar ? c.amber : c.text}>
                  {tooFar
                    ? t('Yeri seçmek için yakınlaştır.')
                    : t('Haritayı kaydır, iğne yerin üstüne gelsin.')}
                </Txt>
              </View>
            </View>
            <View pointerEvents="box-none" style={s.tools}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Uydu görünümü')}
                accessibilityState={{ selected: satellite }}
                onPress={() => {
                  selected();
                  setSatellite(!satellite);
                }}
                style={(p) => [
                  s.round,
                  { backgroundColor: satellite ? c.accent : c.panel },
                  pressed(p),
                ]}
              >
                <Icon name="layers" color={satellite ? c.onAccent : c.text} size={22} />
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ busy: locating }}
                disabled={locating}
                onPress={() => void here()}
                style={(p) => [s.here, { backgroundColor: c.accent }, pressed(p)]}
              >
                {locating ? (
                  <ActivityIndicator color={c.onAccent} />
                ) : (
                  <Icon name="target" color={c.onAccent} size={20} />
                )}
                <Txt kind="button" color={c.onAccent}>
                  {t('Buradayım')}
                </Txt>
              </Pressable>
            </View>
          </View>
          <ScrollView
            automaticallyAdjustKeyboardInsets
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={s.body}
          >
            {open.how === 'add' && open.stops.length > 0 && (
              <View style={s.group}>
                {note(t('Son durduğun yerler'))}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={s.row}
                  contentContainerStyle={s.stops}
                >
                  {open.stops.map((stop) => {
                    const on = !tooFar && !wasMoved(stop, spot);
                    return (
                      <Chip
                        key={stop.at}
                        on={on}
                        choose={() =>
                          go({
                            latitude: stop.latitude,
                            longitude: stop.longitude,
                          })
                        }
                      >
                        <Txt kind="button" color={on ? c.onAccent : c.text} style={s.small}>
                          {[placeName(stop), `${dayName({ startedAt: stop.at })} ${clock(stop.at)}`]
                            .filter(Boolean)
                            .join(', ')}
                        </Txt>
                      </Chip>
                    );
                  })}
                </ScrollView>
              </View>
            )}
            <View style={s.group}>
              {note(t('Burası neresi?'))}
              <View style={s.kinds}>
                {KINDS.map((one) => {
                  const on = one === kind;
                  const color = on ? c.onAccent : c.text;
                  return (
                    <Chip key={one} on={on} choose={() => chooseKind(one)}>
                      <Icon name={placeIcon(one)} color={color} size={18} />
                      <Txt kind="button" color={color} numberOfLines={1}>
                        {one === 'other' ? t('Başka') : nameOf({ kind: one, name: null })}
                      </Txt>
                    </Chip>
                  );
                })}
              </View>
              {kind === 'station' && note(t('Burada durduğunda yakıt alıp almadığın sorulur.'))}
              {movesHome(kind, saved, changing?.id) &&
                note(t('Kayıtlı evinin yerine burası geçer.'), c.amber)}
            </View>
            {kind === 'other' && (
              <View style={s.group}>
                <TextInput
                  accessibilityLabel={t('Yerin adı')}
                  value={name}
                  onChangeText={(typed) => {
                    setName(typed);
                    setNameless(false);
                  }}
                  placeholder={t('Örneğin spor salonu')}
                  placeholderTextColor={c.muted}
                  maxLength={24}
                  returnKeyType="done"
                  style={[s.name, { backgroundColor: c.panel, color: c.text }]}
                />
                {nameless && (
                  <Txt kind="small" color={c.amber} accessibilityRole="alert">
                    {t('Bir ad yaz.')}
                  </Txt>
                )}
                <View style={s.icons}>
                  {OWN_ICONS.map((one) => (
                    <Pressable
                      key={one}
                      accessibilityRole="radio"
                      accessibilityLabel={iconName(one)}
                      accessibilityState={{ checked: one === icon }}
                      onPress={() => {
                        selected();
                        chooseIcon(one);
                      }}
                      style={(p) => [
                        s.icon,
                        { backgroundColor: one === icon ? c.accent : c.panel },
                        pressed(p),
                      ]}
                    >
                      <Icon name={one} color={one === icon ? c.onAccent : c.text} size={23} />
                    </Pressable>
                  ))}
                </View>
              </View>
            )}
            {!!changing?.auto && note(t('Uygulama kendi buldu. Yanlışsa değiştir veya sil.'))}
            {note(t('Yerlerin yalnızca telefonunda durur.'))}
          </ScrollView>
          <View style={s.foot}>
            {open.how !== 'add' && (
              <Pressable
                accessibilityRole="button"
                onPress={drop}
                style={(p) => [s.drop, { backgroundColor: c.panel }, pressed(p)]}
              >
                <Txt kind="button" color={changing ? c.red : c.muted}>
                  {changing ? t('Yeri sil') : t('Bir daha sorma')}
                </Txt>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: !ready }}
              disabled={!ready}
              onPress={save}
              style={(p) => [
                s.save,
                { backgroundColor: c.accent, opacity: ready ? 1 : 0.4 },
                pressed(p),
              ]}
            >
              <Txt kind="button" color={c.onAccent}>
                {t('Kaydet')}
              </Txt>
            </Pressable>
          </View>
          {(search.state === 'done' || search.state === 'failed') && (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              automaticallyAdjustKeyboardInsets
              style={[StyleSheet.absoluteFill, { backgroundColor: c.bg }]}
              contentContainerStyle={s.found}
            >
              {search.state === 'failed'
                ? note(t('Arama yapılamadı. İnternetini kontrol edip tekrar dene.'))
                : search.found.length === 0
                  ? note(t('Bulunamadı. Yakın bir yeri ara, sonra iğneyi haritada yerine getir.'))
                  : search.found.map((one, i) => (
                      <Pressable
                        key={i}
                        accessibilityRole="button"
                        onPress={() => {
                          endSearch();
                          go({
                            latitude: one.latitude,
                            longitude: one.longitude,
                          });
                        }}
                        style={(p) => [s.result, { backgroundColor: c.panel }, pressed(p)]}
                      >
                        <Icon name="place" color={c.accent} size={22} />
                        <View style={s.flex}>
                          <Txt kind="button" color={c.text}>
                            {one.name}
                          </Txt>
                          {!!one.address && note(one.address)}
                        </View>
                      </Pressable>
                    ))}
            </ScrollView>
          )}
        </View>
      </SafeAreaView>
      <PopupHost />
    </Modal>
  );
}

const SIDE = 16;
const s = StyleSheet.create({
  flex: { flex: 1 },
  small: { fontSize: 14 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: SIDE + 4,
    paddingRight: SIDE,
    paddingVertical: 10,
  },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  search: { paddingHorizontal: SIDE, paddingBottom: 10, gap: 4 },
  field: {
    minHeight: 48,
    borderRadius: 24,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  typed: { flex: 1, minHeight: 48, fontSize: 16 },
  map: { marginHorizontal: SIDE, borderRadius: 24, overflow: 'hidden' },
  middle: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // The pin stands on its tip, which is the middle of the map.
  pin: { marginBottom: PIN_HEIGHT },
  hint: {
    position: 'absolute',
    top: 10,
    left: 10,
    right: 10,
    alignItems: 'center',
  },
  pill: { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 5 },
  tools: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    alignItems: 'flex-end',
    gap: 10,
  },
  here: {
    minHeight: 46,
    borderRadius: 23,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  body: { paddingHorizontal: SIDE, paddingVertical: 14, gap: 16 },
  group: { gap: 8 },
  row: { marginHorizontal: -SIDE, flexGrow: 0 },
  stops: { paddingHorizontal: SIDE, gap: 8 },
  chip: {
    minHeight: 44,
    borderRadius: 22,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  name: {
    minHeight: 50,
    borderRadius: 18,
    paddingHorizontal: 16,
    fontSize: 16,
  },
  icons: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  icon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  foot: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: SIDE,
    paddingVertical: 10,
  },
  save: {
    flex: 1,
    minHeight: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  drop: {
    minHeight: 52,
    borderRadius: 26,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  found: { paddingHorizontal: SIDE, gap: 8, paddingBottom: 20 },
  result: {
    minHeight: 60,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
});
