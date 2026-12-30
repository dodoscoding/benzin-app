import { useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { t } from '../i18n';
import { PopupHost } from '../popup/PopupHost';
import { useColors, useDark } from '../screens/colors';
import { Icon } from '../screens/MainScreen';
import { placeName } from '../screens/places';
import { regionFor } from '../screens/route';
import { pressed, Txt } from '../screens/tripParts';
import type { OpenPlace } from './editor';
import { nameOf } from './names';
import { PlaceEditor } from './PlaceEditor';
import { markColor, placeIcon } from './placeIcon';
import type { Halt, VisitedPlace } from './tiles';

const EDGES = { top: 40, right: 40, bottom: 40, left: 40 };

/** All of the driver's own places together, on a map and in a list. */
export function MyPlaces({
  places,
  stops,
  close,
}: {
  places: readonly VisitedPlace[];
  stops: readonly Halt[];
  close: () => void;
}) {
  const c = useColors();
  const dark = useDark();
  const window = useWindowDimensions();
  const width = window.width - 2 * SIDE;
  const height = Math.round(window.height * 0.36);
  const [open, setOpen] = useState<OpenPlace>();
  const map = useRef<MapView>(null);
  const region = useMemo(
    () => regionFor(places, { width, height, edges: EDGES }),
    [places, width, height],
  );
  return (
    <Modal animationType="slide" onRequestClose={close}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
        <View style={s.head}>
          <Txt kind="heading" color={c.text} accessibilityRole="header" style={s.flex}>
            {t('Yerlerim')}
          </Txt>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Kapat')}
            onPress={close}
            style={(p) => [s.close, { backgroundColor: c.panel }, pressed(p)]}
          >
            <Icon name="close" color={c.text} size={20} />
          </Pressable>
        </View>
        {region && (
          <View style={[s.map, { height }]}>
            <MapView
              // Another set of places is another map, which opens around them.
              key={places.map(({ id }) => id).join()}
              ref={map}
              style={StyleSheet.absoluteFill}
              initialRegion={region}
              onMapReady={() => map.current?.animateToRegion(region, 0)}
              userInterfaceStyle={dark ? 'dark' : 'light'}
              rotateEnabled={false}
              pitchEnabled={false}
            >
              {places.map((place) => (
                <Marker
                  key={place.id}
                  coordinate={place}
                  anchor={{ x: 0.5, y: 0.5 }}
                  title={nameOf(place)}
                  onPress={() => setOpen({ how: 'change', place })}
                >
                  <View style={[s.mark, { backgroundColor: markColor(place.kind) }]}>
                    <Icon name={placeIcon(place.kind, place.icon)} color="#ffffff" size={18} />
                  </View>
                </Marker>
              ))}
            </MapView>
          </View>
        )}
        <ScrollView contentContainerStyle={s.list}>
          {places.map((place) => (
            <Pressable
              key={place.id}
              accessibilityRole="button"
              onPress={() => setOpen({ how: 'change', place })}
              style={(p) => [s.place, { backgroundColor: c.panel }, pressed(p)]}
            >
              <View style={[s.icon, { backgroundColor: markColor(place.kind) }]}>
                <Icon name={placeIcon(place.kind, place.icon)} color="#ffffff" size={22} />
              </View>
              <View style={s.flex}>
                <Txt kind="button" color={c.text}>
                  {nameOf(place)}
                </Txt>
                <Txt kind="small" color={c.muted}>
                  {[
                    placeName(place),
                    t('{n} kez', { n: place.visits }),
                    place.auto ? t('Otomatik') : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Txt>
              </View>
              <Icon name="next" color={c.muted} size={18} />
            </Pressable>
          ))}
          {!places.length && (
            <Txt color={c.muted}>{t('Kayıtlı yerin yok. Evini veya işini ekleyebilirsin.')}</Txt>
          )}
          <Txt kind="small" color={c.muted}>
            {t('Yerlerin yalnızca telefonunda durur.')}
          </Txt>
        </ScrollView>
        <Pressable
          accessibilityRole="button"
          onPress={() => setOpen({ how: 'add', stops })}
          style={(p) => [s.add, { backgroundColor: c.accent }, pressed(p)]}
        >
          <Icon name="plus" color={c.onAccent} size={20} />
          <Txt kind="button" color={c.onAccent}>
            {t('Yer ekle')}
          </Txt>
        </Pressable>
      </SafeAreaView>
      {/* Inside, as iOS shows one page over another only from the page on top. */}
      {open && <PlaceEditor open={open} close={() => setOpen(undefined)} />}
      <PopupHost />
    </Modal>
  );
}

const SIDE = 16;
const s = StyleSheet.create({
  flex: { flex: 1 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: SIDE + 4,
    paddingRight: SIDE,
    paddingVertical: 10,
  },
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  map: { marginHorizontal: SIDE, borderRadius: 24, overflow: 'hidden' },
  mark: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 2,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: { padding: SIDE, gap: 10 },
  place: {
    minHeight: 68,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  icon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  add: {
    minHeight: 52,
    borderRadius: 26,
    marginHorizontal: SIDE,
    marginVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
