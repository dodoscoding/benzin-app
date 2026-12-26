import { type ComponentRef, type ReactNode, type Ref, useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ImageSourcePropType,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import storage from 'expo-sqlite/kv-store';
import { StatusBar } from 'expo-status-bar';
import { useColors } from './colors';
import { SceneBackground, SceneWeather } from './SceneBackground';
import { ScenePicker } from './ScenePicker';
import { StandingCar, STANDING_HEIGHT } from './StandingCar';
import { sideStance } from './stance';
import { SCENE_NAMES, sceneFrom, type Road, type Scene } from './scenes';
import type { Fuel } from 'fuel-engine';
import { selected } from '../haptics';
import { TankBar } from './TankBar';
import { useCarSwipe } from './useCarSwipe';
import { useReducedMotion } from './useReducedMotion';
import { clock, date, dayBefore, number, type Drive, isHighway } from './trips';
import { useLocalDay } from './useLocalDay';
import { fuelDisplay, updateText } from './main';

const paths = {
  ok: 'm5 13 4 4L19 7',
  pump: 'M3 21h12M5 21V4q0-1 1-1h6q1 0 1 1v17M5 10h8m0 3h2q2 0 2 2v2a2 2 0 0 0 4 0V8l-4-4',
  meter: 'M3 18a10 10 0 1 1 18 0H3Zm9-4 5-6',
  next: 'm9 6 6 6-6 6',
  back: 'm15 5-7 7 7 7',
  settings:
    'M9 2h6l.6 3 2.2 1.3 2.8-.9 2.2 4-2.2 2v2.3l2 1.8-2.4 4-2.7-.8-2 1.1L15 22H9l-.5-2.5-2-1.1-2.7.8-2.4-4 2-1.8v-2.6l-2-1.8 2.4-4 2.7.8 2-1.1Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  close: 'M6 6l12 12M18 6 6 18',
  scene: 'M3 5h18v14H3Zm0 11 5-5 4 4 3-3 6 5M16 9h.01',
  help: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3q-1 .5-1 1.7m0 3h.01',
};
export function Icon({
  name,
  color,
  size = 21,
}: {
  name: keyof typeof paths;
  color: string;
  size?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={paths[name]}
        fill="none"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const SCENE_KEY = 'scene';
function savedScene(): Scene {
  try {
    return sceneFrom(storage.getItemSync(SCENE_KEY));
  } catch {
    return sceneFrom(null);
  }
}

/** On a road the texts are white in both themes, as every sky is dark at the top. */
const onScene = { text: '#ffffff', muted: '#e3e9f1', pill: '#0b121c8c' };

const slides = ['Soldan görünüm', 'Sağdan görünüm', 'Yakından görünüm'];
function CarSlides({
  image,
  reduced,
  road,
  swipeChangesView,
  swipe,
}: {
  image: ImageSourcePropType;
  reduced?: boolean;
  road?: Road;
  /** Whether a swipe changes the view. Otherwise it changes the car, and only the dots do. */
  swipeChangesView: boolean;
  /** Moves the car, not the dots, under a swipe to another car. */
  swipe: Pick<ReturnType<typeof useCarSwipe>, 'panHandlers' | 'swipeStyle'>;
}) {
  const c = useColors();
  const dot = road ? onScene.text : c.text,
    otherDot = road ? '#ffffff80' : c.line;
  const [width, setWidth] = useState(0);
  const [page, setPage] = useState(0);
  // The view last chosen. `page` already changes under the finger, so a tick can't be judged by it.
  const settled = useRef(0);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const source = Image.resolveAssetSource(image);
  const ratio = source?.width && source.height ? source.height / source.width : 826 / 1903;
  const height = road ? STANDING_HEIGHT : 256,
    ground = 26;
  // Enlarged, it would no longer fit the road.
  const views = road ? slides.slice(0, 2) : slides;
  // The largest size that still shows the roof and the wheels.
  const close = (height - ground) / ratio;
  const whole = Math.min(width * 0.97, close);
  // A road has one view fewer, so the last one may be gone.
  useEffect(() => {
    settled.current = Math.min(settled.current, views.length - 1);
  }, [views.length]);
  const settle = (view: number) => {
    if (view !== settled.current) selected();
    settled.current = view;
  };
  const viewAt = (x: number) => Math.max(0, Math.min(views.length - 1, Math.round(x / width)));

  return (
    <>
      <Animated.View
        {...swipe.panHandlers}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          setWidth(w);
          scroll.current?.scrollTo({ x: page * w, animated: false });
        }}
        style={[{ height, marginHorizontal: -22, marginTop: 10 }, swipe.swipeStyle]}
      >
        <ScrollView
          horizontal
          ref={scroll}
          scrollEnabled={swipeChangesView}
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          directionalLockEnabled
          onScroll={(e) => {
            if (width) setPage(viewAt(e.nativeEvent.contentOffset.x));
          }}
          scrollEventThrottle={32}
          // On release iOS already knows the view it will come to rest on.
          onScrollEndDrag={(e) => {
            const x = e.nativeEvent.targetContentOffset?.x;
            if (width && x !== undefined) settle(viewAt(x));
          }}
        >
          {width > 0 &&
            views.map((label, i) => {
              if (road)
                return (
                  <StandingCar
                    key={label}
                    source={image}
                    label={label}
                    stance={sideStance}
                    width={width}
                    ratio={ratio}
                    road={road}
                    side
                    mirrored={i === 1}
                  />
                );
              const size = i === 2 ? close : whole;
              return (
                <View key={label} style={{ width, height, overflow: 'hidden' }}>
                  <Image
                    source={image}
                    accessibilityLabel={label}
                    resizeMode="contain"
                    style={[
                      { position: 'absolute', width: size, height: size * ratio, bottom: ground },
                      // The close-up starts at the page margin and runs off the right edge.
                      i === 2
                        ? { left: 22 }
                        : {
                            left: (width - whole) / 2,
                            transform: [{ scaleX: i === 1 ? -1 : 1 }],
                          },
                    ]}
                  />
                </View>
              );
            })}
        </ScrollView>
      </Animated.View>
      <View style={s.dots}>
        {views.map((label, i) => (
          <Pressable
            key={label}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityState={{ selected: page === i }}
            style={s.dotButton}
            onPress={() => {
              settle(i);
              setPage(i);
              scroll.current?.scrollTo({ x: i * width, animated: !reduced });
            }}
          >
            <View
              style={{
                width: page === i ? 22 : 8,
                height: 8,
                borderRadius: 4,
                backgroundColor: page === i ? dot : otherDot,
              }}
            />
          </Pressable>
        ))}
      </View>
    </>
  );
}

type Entries = { onFill: () => void; onReading: () => void };
export function EntryButtons({ low, onFill, onReading }: Entries & { low: boolean }) {
  const c = useColors();
  const ink = low ? c.onAmber : c.text;
  return (
    <View style={s.actions}>
      <Pressable
        accessibilityRole="button"
        style={({ pressed }) => [
          s.action,
          {
            flex: low ? 1.7 : 1,
            backgroundColor: low ? c.amber : c.panel,
            opacity: pressed ? 0.65 : 1,
          },
        ]}
        onPress={onFill}
      >
        <Icon name="pump" color={ink} />
        <Text style={[s.strong, { color: ink }]}>Yakıt ekle</Text>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        style={({ pressed }) => [
          s.action,
          { flex: 1, backgroundColor: c.panel, opacity: pressed ? 0.65 : 1 },
        ]}
        onPress={onReading}
      >
        <Icon name="meter" color={c.text} />
        <Text style={[s.strong, { color: c.text }]}>Km gir</Text>
      </Pressable>
    </View>
  );
}

type Props = Entries & {
  name: string;
  /** Given the road it stands on, and how to say that it faces the other way. */
  garageImage?: (
    road: Road | undefined,
    onMirrored: (mirrored: boolean) => void,
    onFailed: () => void,
  ) => ReactNode;
  onSettings?: () => void;
  onRecords?: () => void;
  tracking?: 'on' | 'off' | 'limited';
  vehicles?: { id: number; name: string }[];
  activeId?: number;
  onSwitch?: (id: number) => void;
  onFleet?: () => void;
  fleetNotice?: string;
  onRename?: () => void;
  onEditCar?: () => void;
  image: ImageSourcePropType;
  updatedAt: number | null;
  /** Null when the fuel level is unknown. */
  fuel: Pick<Fuel, 'litres' | 'rangeKm'> | null;
  capacity: number;
  lastTrip?: Drive;
  /** Station questions. They go below the range, so the car and the tank bar stay in view. */
  cards?: ReactNode;
  onTrips: () => void;
  onFuel: () => void;
  /** Offered while the fuel level is unknown. */
  onEnterLevel: () => void;
  onExitPreview?: () => void;
  /** Set while the opening plays, which lands on the tank bar. */
  tankRef?: Ref<ComponentRef<typeof View>>;
  onHelp?: () => void;
};
export function MainScreen({
  name,
  garageImage,
  onSettings,
  onRecords,
  tracking,
  onFleet,
  vehicles,
  activeId,
  onSwitch,
  fleetNotice,
  onRename,
  onEditCar,
  image,
  updatedAt,
  fuel,
  capacity,
  lastTrip,
  cards,
  onTrips,
  onFuel,
  onEnterLevel,
  onFill,
  onReading,
  onExitPreview,
  tankRef,
  onHelp,
}: Props) {
  const c = useColors();
  const { width } = useWindowDimensions();
  const [scene, setScene] = useState(savedScene);
  const [mirrored, setMirrored] = useState(false);
  // Set when the saved photo can't be loaded. The drawing takes its place until the next time.
  const [noPhoto, setNoPhoto] = useState(false);
  const photo = noPhoto ? undefined : garageImage;
  const [choosing, setChoosing] = useState(false);
  const road = scene === 'plain' ? undefined : scene;
  // The colours of what stands on the road; everything below it keeps the theme's own.
  const top = road
    ? { ...onScene, accent: onScene.text }
    : { text: c.text, muted: c.muted, pill: c.panel, accent: c.accent };
  const chooseScene = (next: Scene) => {
    if (next !== scene) selected();
    setScene(next);
    try {
      storage.setItemSync(SCENE_KEY, next);
    } catch {
      console.warn('Scene not saved');
    }
  };
  const reduced = useReducedMotion();
  const [expanded, expand] = useState(false);
  const switchable = !!onSwitch && !!vehicles && vehicles.length > 1;
  // The driver's own change of car. onSwitch also runs for the open car, as it clears other state.
  const changeCar = (id: number) => {
    if (id !== activeId) selected();
    onSwitch?.(id);
  };
  const carSwipe = useCarSwipe({
    activeId,
    cars: switchable ? vehicles.map((v) => v.id) : [],
    width,
    reduced,
    changeCar,
    onCarChanged: () => {
      expand(false);
      setNoPhoto(false);
    },
  });
  const [slosh, setSlosh] = useState(false);
  const { low, km, litres } = fuelDisplay(fuel, capacity);
  const now = useLocalDay();
  const updated = updateText(updatedAt, now);
  const day = lastTrip && date(lastTrip.startedAt);
  const when = day === date(now) ? 'bugün' : day === date(dayBefore(now)) ? 'dün' : day;
  const pill = (label: string, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [s.pill, { backgroundColor: top.pill, opacity: pressed ? 0.6 : 1 }]}
    >
      <Text style={[s.pillText, { color: top.accent }]}>{label}</Text>
    </Pressable>
  );
  return (
    <ScrollView
      contentContainerStyle={s.page}
      // The sky goes on behind the status bar.
      style={{ backgroundColor: c.bg, overflow: road ? 'visible' : 'scroll' }}
      showsVerticalScrollIndicator={false}
      scrollEnabled={!slosh && !carSwipe.swiping}
      onAccessibilityEscape={onExitPreview}
    >
      <StatusBar style={road ? 'light' : 'auto'} />
      <View style={[s.top, road && { paddingBottom: photo ? 38 : 22 }]}>
        {road && (
          <SceneBackground
            scene={road}
            width={width}
            wheels={photo ? 70 : 94}
            side={!photo}
            mirrored={!!photo && mirrored}
          />
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Pressable
            style={{ flex: 1 }}
            onPress={switchable ? () => expand(!expanded) : onEditCar}
            accessibilityState={switchable ? { expanded } : undefined}
            accessibilityLabel={switchable ? name + ' · Araç değiştir' : undefined}
            accessibilityRole={onEditCar ? 'button' : undefined}
            onLongPress={onExitPreview}
            disabled={!onExitPreview && !onEditCar}
            accessibilityHint={onExitPreview ? 'Sürüş testine dönmek için basılı tut' : undefined}
          >
            <Text
              accessibilityRole="header"
              style={{
                fontSize: 20,
                lineHeight: 28,
                fontWeight: '600',
                letterSpacing: -0.2,
                color: top.text,
              }}
            >
              {name}
              {switchable ? (expanded ? '  ⌃' : '  ⌄') : ''}
            </Text>
            {updated && <Text style={[s.small, { color: top.muted }]}>{updated}</Text>}
          </Pressable>
          {switchable && (
            <Pressable
              accessibilityLabel="Sonraki araç"
              accessibilityRole="button"
              onPress={() =>
                changeCar(
                  vehicles[(vehicles.findIndex((v) => v.id === activeId) + 1) % vehicles.length].id,
                )
              }
              style={{
                height: 44,
                width: 44,
                backgroundColor: top.pill,
                borderRadius: 22,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="next" color={top.accent} />
            </Pressable>
          )}
          {onHelp && (
            <Pressable
              accessibilityLabel="Nasıl çalışır?"
              accessibilityRole="button"
              onPress={onHelp}
              style={({ pressed }) => [s.help, { opacity: pressed ? 0.6 : 1 }]}
            >
              <Icon name="help" size={24} color={top.text} />
            </Pressable>
          )}
          {onSettings && (
            <Pressable
              accessibilityLabel="Ayarlar"
              accessibilityRole="button"
              onPress={onSettings}
              style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}
            >
              <Icon name="settings" size={24} color={top.text} />
            </Pressable>
          )}
        </View>
        {expanded && switchable && (
          <View
            style={{
              backgroundColor: c.panel,
              borderRadius: 18,
              paddingHorizontal: 16,
              marginTop: 6,
            }}
          >
            {vehicles.map((v) => (
              <Pressable
                key={v.id}
                accessibilityRole="button"
                accessibilityState={{ selected: v.id === activeId }}
                onPress={() => {
                  expand(false);
                  changeCar(v.id);
                }}
                style={s.all}
              >
                <Text style={[s.strong, { color: v.id === activeId ? c.accent : c.text }]}>
                  {v.name} · #{v.id}
                  {v.id === activeId ? '  ✓' : ''}
                </Text>
              </Pressable>
            ))}
            <Pressable accessibilityRole="button" onPress={onEditCar} style={s.all}>
              <Text style={[s.strong, { color: c.accent }]}>Araç bilgilerini düzenle ›</Text>
            </Pressable>
          </View>
        )}
        <View style={s.pills}>
          {pill('Yolculuklar  ›', onTrips)}
          {onFleet && pill('Araçlarım', onFleet)}
          {onEditCar && pill('İsmi düzenle', onRename ?? onEditCar)}
        </View>
        {fleetNotice && (
          <Pressable
            accessibilityRole="button"
            onPress={onFleet}
            style={[s.pill, s.notice, { backgroundColor: c.panel }]}
          >
            <Text style={[s.strong, { color: c.amber }]}>{fleetNotice} ›</Text>
          </Pressable>
        )}
        <View>
          <Animated.View
            style={[{ marginHorizontal: road && photo ? -22 : 0 }, carSwipe.style]}
          >
            {photo ? (
              <Animated.View {...carSwipe.panHandlers} style={carSwipe.swipeStyle}>
                {photo(road, setMirrored, () => setNoPhoto(true))}
              </Animated.View>
            ) : (
              <CarSlides
                image={image}
                reduced={reduced}
                road={road}
                swipeChangesView={!switchable}
                swipe={carSwipe}
              />
            )}
          </Animated.View>
        </View>
        {road && <SceneWeather scene={road} width={width} reduced={reduced} />}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tema seç"
          hitSlop={4}
          accessibilityValue={{ text: SCENE_NAMES[scene] }}
          onPress={() => setChoosing(true)}
          style={({ pressed }) => [
            s.pill,
            s.theme,
            { bottom: road ? 33 : photo ? 26 : 0 },
            { backgroundColor: top.pill, opacity: pressed ? 0.6 : 1 },
          ]}
        >
          <Icon name="scene" color={top.text} size={18} />
          <Text style={[s.pillText, { color: top.text }]}>Tema</Text>
        </Pressable>
      </View>
      <View style={[s.sheet, road && [s.onRoad, { backgroundColor: c.bg }]]}>
        {!road && (
          <View
            pointerEvents="none"
            style={{
              height: StyleSheet.hairlineWidth,
              backgroundColor: c.line,
              opacity: 0.85,
              marginTop: photo ? -20 : 4,
              marginBottom: photo ? 20 : 12,
            }}
          />
        )}
        <TankBar
          ref={tankRef}
          litres={fuel?.litres ?? null}
          capacity={capacity}
          low={low}
          reduced={reduced}
          haptics
          onSideways={setSlosh}
        />
        <View style={s.amounts}>
          {litres && (
            <>
              <Text style={[s.strong, { color: c.text }]}>{litres.left}</Text>
              <Text style={[s.text, { color: c.muted }]}>{litres.empty}</Text>
            </>
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            km === null ? 'Yakıt seviyesi bilinmiyor' : 'Tahmini menzil yaklaşık ' + km + ' km'
          }
          accessibilityHint="Yakıt ayrıntısını açar"
          onPress={onFuel}
          style={({ pressed }) => [s.go, { borderColor: c.line, opacity: pressed ? 0.6 : 1 }]}
        >
          <Text style={[s.text, { flex: 1, color: c.text }]}>
            {km === null ? 'Yakıt seviyesi bilinmiyor' : 'Tahmini menzil'}
          </Text>
          {km !== null && (
            <Text
              style={{
                color: low ? c.amber : c.text,
                fontSize: 25,
                fontWeight: '600',
                letterSpacing: -0.75,
                fontVariant: ['tabular-nums'],
                transform: [{ scaleX: 1.2 }],
                marginHorizontal: 10,
              }}
            >
              ~{number(km)}
              <Text style={{ fontSize: 14, fontWeight: '500', letterSpacing: 0 }}> km</Text>
            </Text>
          )}
          <Icon name="next" size={17} color={c.muted} />
        </Pressable>
        {fuel === null && (
          <Pressable
            accessibilityRole="button"
            onPress={onEnterLevel}
            style={({ pressed }) => [
              s.level,
              { backgroundColor: c.accent, opacity: pressed ? 0.65 : 1 },
            ]}
          >
            <Text style={[s.strong, { color: c.onAccent }]}>Seviyeyi gir</Text>
          </Pressable>
        )}
        {cards}
        <View style={s.last}>
          {lastTrip ? (
            <>
              <Image
                accessible={false}
                source={
                  isHighway(lastTrip) ? require('./icons/road.png') : require('./icons/city.png')
                }
                style={{ width: 22, height: 22, tintColor: c.accent }}
              />
              <View style={{ flex: 1 }}>
                <Text style={[s.strong, { color: c.text }]}>
                  {number(lastTrip.distanceKm, 1)} km
                </Text>
                <Text style={[s.small, { color: c.muted }]}>
                  Son yolculuk, {when} {clock(lastTrip.startedAt)}
                </Text>
              </View>
            </>
          ) : (
            <Text style={[s.text, { color: c.text, flex: 1 }]}>Henüz yolculuk yok</Text>
          )}
          <Pressable accessibilityRole="button" onPress={onTrips} style={s.all}>
            <Text style={[s.strong, { color: c.accent }]}>{lastTrip ? 'Tümü' : 'Görüntüle'}</Text>
          </Pressable>
        </View>
        <EntryButtons low={low} onFill={onFill} onReading={onReading} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' }}>
          {onRecords && (
            <Pressable accessibilityRole="button" onPress={onRecords} style={s.all}>
              <Text style={[s.strong, { color: c.accent }]}>Kayıt geçmişi</Text>
            </Pressable>
          )}
          {onSettings && (
            <Pressable accessibilityRole="button" onPress={onSettings} style={s.all}>
              <Text style={[s.small, { color: tracking === 'limited' ? c.amber : c.muted }]}>
                {tracking === 'on'
                  ? 'Takip açık'
                  : tracking === 'off'
                    ? 'Takip kapalı'
                    : tracking === 'limited'
                      ? 'İzin sınırlı'
                      : 'Takip ayarları'}{' '}
                ›
              </Text>
            </Pressable>
          )}
        </View>
      </View>
      {choosing && (
        <ScenePicker scene={scene} onChange={chooseScene} close={() => setChoosing(false)} />
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { flexGrow: 1 },
  top: { paddingHorizontal: 22, paddingTop: 8 },
  sheet: { flexGrow: 1, paddingHorizontal: 22, paddingBottom: 4 },
  onRoad: {
    marginTop: -26,
    paddingTop: 18,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 6 },
  pill: {
    minHeight: 44,
    paddingHorizontal: 13,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  pillText: { fontSize: 14, lineHeight: 20, fontWeight: '600' },
  notice: { alignSelf: 'flex-start', marginTop: 8 },
  theme: { position: 'absolute', right: 14, minHeight: 40 },
  name: { marginTop: -8, paddingTop: 8 },
  help: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: { fontSize: 15, lineHeight: 21 },
  strong: { fontSize: 15, lineHeight: 21, fontWeight: '600', flexShrink: 1 },
  small: { fontSize: 13, lineHeight: 20 },
  dots: { flexDirection: 'row', justifyContent: 'center', marginBottom: 8 },
  dotButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  amounts: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 10,
    marginHorizontal: 4,
    marginBottom: 14,
  },
  go: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 56,
    borderTopWidth: 1,
    borderBottomWidth: 1,
  },
  level: {
    minHeight: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  last: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 9,
    marginBottom: 'auto',
  },
  all: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  actions: { flexDirection: 'row', gap: 10, paddingTop: 10 },
  action: {
    minHeight: 52,
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
});
