import { useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { refused, selected } from '../haptics';
import { t } from '../i18n';
import { PopupHost } from '../popup/PopupHost';
import { notSaved, placeDeleted, placeNotDeleted, placeSaved } from '../popup/results';
import { useColors } from '../screens/colors';
import { Icon } from '../screens/MainScreen';
import { placeName } from '../screens/places';
import { TripMap } from '../screens/TripMap';
import { pressed, Txt } from '../screens/tripParts';
import { clock, dayName } from '../screens/trips';
import type { Position } from '../tracking/trip';
import { nameOf } from './names';
import { placeIcon } from './placeIcon';
import { refusePlace, removePlace, savePlace } from './store';
import { question, type VisitedPlace } from './tiles';
import type { PlaceKind, Suggestion } from './visits';

/** What the sheet was opened for. */
export type OpenPlace =
  | { how: 'change'; place: VisitedPlace }
  | { how: 'confirm'; place: Suggestion }
  | { how: 'add'; stops: readonly (Position & { at: number })[] };

const KINDS: readonly PlaceKind[] = ['home', 'work', 'school', 'station', 'other'];
const MAP = 170;
const EDGES = { top: 50, right: 40, bottom: 32, left: 40 };

/** One place on a map: what it is, and what can be done with it. */
export function PlaceSheet({ open, close }: { open: OpenPlace; close: () => void }) {
  const c = useColors();
  const width = Math.min(useWindowDimensions().width, 500) - 44;
  const [stop, chooseStop] = useState(0);
  const [kind, chooseKind] = useState<PlaceKind | null>(
    open.how === 'change' ? open.place.kind : open.how === 'confirm' ? open.place.guess : null,
  );
  const [name, setName] = useState((open.how === 'change' && open.place.name) || '');
  const [nameless, setNameless] = useState(false);
  const spot: Position | undefined = open.how === 'add' ? open.stops[stop] : open.place;
  // The map draws roads, so the place is one without a length.
  const roads = useMemo(() => (spot ? [{ points: [spot, spot] }] : []), [spot]);
  const town = placeName(spot);
  const title =
    open.how === 'change'
      ? nameOf(open.place)
      : open.how === 'confirm'
        ? question(open.place.guess)
        : t('Yer ekle');
  const about =
    open.how === 'add'
      ? open.stops.length
        ? t('Son park ettiğin yerlerden seç.')
        : t('Adlandırılmamış bir park yerin yok. Yeni bir yere park edince burada görünür.')
      : [town, t('Buraya {n} kez park ettin.', { n: open.place.visits })]
          .filter(Boolean)
          .join(' · ');

  function save() {
    if (!spot || !kind) return;
    try {
      if (!savePlace(spot, kind, name, open.how === 'change' ? open.place.id : undefined)) {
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
      if (open.how === 'change') removePlace(open.place.id);
      else refusePlace(open.place);
    } catch (error) {
      console.error('Place not removed', error);
      return open.how === 'change' ? placeNotDeleted() : notSaved();
    }
    if (open.how === 'change') placeDeleted();
    close();
  }

  return (
    <Modal transparent animationType="fade" onRequestClose={close}>
      <KeyboardAvoidingView behavior="padding" style={s.overlay}>
        <Pressable accessible={false} onPress={close} style={StyleSheet.absoluteFill} />
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={close}
          style={[s.sheet, { backgroundColor: c.bg }]}
        >
          <View style={s.head}>
            <View style={s.flex}>
              <Txt kind="heading" color={c.text} accessibilityRole="header">
                {title}
              </Txt>
              <Txt kind="small" color={c.muted}>
                {about}
              </Txt>
              {open.how === 'change' && !!open.place.auto && (
                <Txt kind="small" color={c.muted}>
                  {t('Uygulama kendi buldu. Yanlışsa değiştir veya sil.')}
                </Txt>
              )}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Kapat')}
              onPress={close}
              style={(p) => [s.close, { backgroundColor: c.panel }, pressed(p)]}
            >
              <Icon name="close" color={c.text} size={20} />
            </Pressable>
          </View>
          {spot && (
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={s.body}
            >
              <View style={s.map}>
                <TripMap small routes={roads} width={width} height={MAP} edges={EDGES} />
              </View>
              {open.how === 'add' && (
                <View style={[s.stops, { backgroundColor: c.panel }]}>
                  {open.stops.map((one, i) => (
                    <Pressable
                      key={one.at}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: i === stop }}
                      onPress={() => {
                        selected();
                        chooseStop(i);
                      }}
                      style={(p) => [
                        s.stop,
                        i > 0 && {
                          borderTopWidth: StyleSheet.hairlineWidth,
                          borderTopColor: c.line,
                        },
                        pressed(p),
                      ]}
                    >
                      <Txt color={c.text} style={s.flex}>
                        {[`${dayName({ startedAt: one.at })} ${clock(one.at)}`, placeName(one)]
                          .filter(Boolean)
                          .join(', ')}
                      </Txt>
                      {i === stop && <Icon name="ok" color={c.accent} size={20} />}
                    </Pressable>
                  ))}
                </View>
              )}
              <View style={s.kinds}>
                {KINDS.map((one) => {
                  const on = one === kind;
                  const color = on ? c.onAccent : c.text;
                  return (
                    <Pressable
                      key={one}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      onPress={() => {
                        selected();
                        chooseKind(one);
                      }}
                      style={(p) => [
                        s.kind,
                        { backgroundColor: on ? c.accent : c.panel },
                        pressed(p),
                      ]}
                    >
                      <Icon name={placeIcon(one)} color={color} size={18} />
                      <Txt kind="button" color={color} numberOfLines={1}>
                        {one === 'other' ? t('Başka') : nameOf({ kind: one, name: null })}
                      </Txt>
                    </Pressable>
                  );
                })}
              </View>
              {kind === 'station' && (
                <Txt kind="small" color={c.muted}>
                  {t('Burada durduğunda yakıt alıp almadığın sorulur.')}
                </Txt>
              )}
              {kind === 'other' && (
                <View style={{ gap: 6 }}>
                  <TextInput
                    accessibilityLabel={t('Yerin adı')}
                    value={name}
                    onChangeText={(text) => {
                      setName(text);
                      setNameless(false);
                    }}
                    placeholder={t('Örneğin spor salonu')}
                    placeholderTextColor={c.muted}
                    maxLength={24}
                    returnKeyType="done"
                    onSubmitEditing={save}
                    style={[s.name, { backgroundColor: c.panel, color: c.text }]}
                  />
                  {nameless && (
                    <Txt kind="small" color={c.amber} accessibilityRole="alert">
                      {t('Bir ad yaz.')}
                    </Txt>
                  )}
                </View>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ disabled: !kind }}
                disabled={!kind}
                onPress={save}
                style={(p) => [
                  s.save,
                  { backgroundColor: c.accent, opacity: kind ? 1 : 0.4 },
                  pressed(p),
                ]}
              >
                <Txt kind="button" color={c.onAccent}>
                  {t('Kaydet')}
                </Txt>
              </Pressable>
              {open.how !== 'add' && (
                <Pressable
                  accessibilityRole="button"
                  onPress={drop}
                  style={(p) => [s.drop, pressed(p)]}
                >
                  <Txt kind="button" color={open.how === 'change' ? c.red : c.muted}>
                    {open.how === 'change' ? t('Yeri sil') : t('Bir daha sorma')}
                  </Txt>
                </Pressable>
              )}
              <Txt kind="small" color={c.muted} style={s.note}>
                {t('Yerlerin yalnızca telefonunda durur.')}
              </Txt>
            </ScrollView>
          )}
        </View>
      </KeyboardAvoidingView>
      <PopupHost />
    </Modal>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#00000080' },
  sheet: {
    maxHeight: '92%',
    paddingTop: 18,
    paddingHorizontal: 22,
    paddingBottom: 30,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 14 },
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { gap: 12 },
  map: { borderRadius: 22, overflow: 'hidden' },
  stops: { borderRadius: 18, paddingHorizontal: 16 },
  stop: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 6 },
  kinds: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  kind: {
    flexGrow: 1,
    minHeight: 46,
    borderRadius: 23,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  name: { minHeight: 50, borderRadius: 18, paddingHorizontal: 16, fontSize: 16 },
  save: { minHeight: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
  drop: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  note: { textAlign: 'center' },
});
