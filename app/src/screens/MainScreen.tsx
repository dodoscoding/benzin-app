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
import { StatusBar } from 'expo-status-bar';
import { useColors } from './colors';
import { SceneBackground, SceneWeather } from './SceneBackground';
import { ScenePicker } from './ScenePicker';
import { PausedNotice } from './PausedNotice';
import { StandingCar, STANDING_HEIGHT } from './StandingCar';
import { sideStance } from './stance';
import { onSceneChanged, savedChoice, savedScene } from './savedScene';
import { SCENE_NAMES, type Road } from './scenes';
import type { Fuel } from 'fuel-engine';
import { selected } from '../haptics';
import { TankBar } from './TankBar';
import { useCarSwipe } from './useCarSwipe';
import { useReducedMotion } from './useReducedMotion';
import { clock, date, dayBefore, number, type Drive, isHighway } from './trips';
import { useLocalDay } from './useLocalDay';
import { fuelDisplay, updateText } from './main';
import { t } from '../i18n';

const paths = {
  ok: 'm5 13 4 4L19 7',
  pump: 'M3 21h12M5 21V4q0-1 1-1h6q1 0 1 1v17M5 10h8m0 3h2q2 0 2 2v2a2 2 0 0 0 4 0V8l-4-4',
  meter: 'M3 18a10 10 0 1 1 18 0H3Zm9-4 5-6',
  next: 'm9 6 6 6-6 6',
  back: 'm15 5-7 7 7 7',
  layers: 'm12 3 9 5-9 5-9-5ZM3 12l9 5 9-5M3 16l9 5 9-5',
  target: 'M12 17a5 5 0 1 0 0-10 5 5 0 0 0 0 10ZM12 2v5M12 17v5M2 12h5M17 12h5',
  expand: 'M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7',
  navigate: 'M21 3 3 10.5l7.5 3L13.5 21Z',
  settings:
    'M9 2h6l.6 3 2.2 1.3 2.8-.9 2.2 4-2.2 2v2.3l2 1.8-2.4 4-2.7-.8-2 1.1L15 22H9l-.5-2.5-2-1.1-2.7.8-2.4-4 2-1.8v-2.6l-2-1.8 2.4-4 2.7.8 2-1.1Z M15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
  close: 'M6 6l12 12M18 6 6 18',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
  scene: 'M3 5h18v14H3Zm0 11 5-5 4 4 3-3 6 5M16 9h.01',
  car: 'M4 16v-4l2-5q.4-1 1.5-1h9q1.1 0 1.5 1l2 5v4q0 1-1 1H5q-1 0-1-1ZM4.5 11.5h15M7.5 14.3h.01M16.5 14.3h.01M6 17v2M18 17v2',
  route:
    'M6 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM18 7a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM8 19h7.5a3.5 3.5 0 0 0 0-7h-7a3.5 3.5 0 0 1 0-7H16',
  home: 'M4 11 12 4l8 7v9h-5v-6H9v6H4Z',
  work: 'M3 8h18v12H3ZM9 8V5h6v3M3 13h18',
  school: 'M2 9l10-5 10 5-10 5ZM6 11.5V17q6 4 12 0v-5.5M22 9v6',
  parking: 'M8.5 20V4.5H13a4.75 4.75 0 0 1 0 9.5H8.5',
  place: 'M12 21C11 16 5 14 5 9a7 7 0 0 1 14 0c0 5-6 7-7 12ZM14.5 9a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  plus: 'M12 5v14M5 12h14',
  licence: 'M7.5 3 3 21M16.5 3 21 21M12 4v3M12 10.5v3M12 17v4',
  shield: 'm12 3 8 3v6c0 5-3.5 8-8 9.5C7.5 20 4 17 4 12V6ZM8.5 12l2.5 2.5 4.5-5',
  search: 'M17.5 11a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0ZM16 16l5 5',
  heart: 'M12 20C7 16 3.5 13 3.5 8.8A4.3 4.3 0 0 1 12 7.5a4.3 4.3 0 0 1 8.5 1.3C20.5 13 17 16 12 20Z',
  cart: 'M2 4h3l2.5 11h10.5l2-8H6M10 19.5a1 1 0 1 1-2 0 1 1 0 0 1 2 0M18 19.5a1 1 0 1 1-2 0 1 1 0 0 1 2 0',
  gym: 'M8 12h8M8 6v12M16 6v12M5 8.5v7M19 8.5v7M2.5 11v2M21.5 11v2',
  food: 'M7 3v18M4 3v4a3 3 0 0 0 6 0V3M17 21V3q-4 3-4 9 0 2 4 2',
  health: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z',
  sea: 'M2 9q2.5-3 5 0t5 0 5 0 5 0M2 15q2.5-3 5 0t5 0 5 0 5 0',
  star: 'm12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.3-5.6-3.1-5.6 3.1L7.6 14 3 9.6l6.3-.8Z',
  police: 'M3.5 10C6 6.5 9 5 12 5s6 1.5 8.5 5l-2.7 3.2H6.2ZM6.2 13.2V16q5.8 3 11.6 0v-2.8M12 8v2.2',
  map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2ZM9 4v14M15 6v14',
  wrench:
    'M14.5 6.5a4.3 4.3 0 0 1 5.5-3l-2.8 2.8.5 2 2 .5L22.5 6a4.3 4.3 0 0 1-5.8 5.3L8 20a2.3 2.3 0 0 1-3.3-3.3l8.7-8.7q.2-.8 1.1-1.5Z',
  garage: 'M3 21V9l9-5 9 5v12M7 21v-9h10v9M7 15h10M7 18h10',
};
export function Icon({
  name,
  color,
  size = 21,
  weight = 1.8,
}: {
  name: keyof typeof paths;
  color: string;
  size?: number;
  /** Of its lines. A small one needs more to be seen on a map. */
  weight?: number;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path
        d={paths[name]}
        fill="none"
        stroke={color}
        strokeWidth={weight}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

/** On a road the texts are white in both themes, as every sky is dark at the top. */
const onScene = { text: '#ffffff', muted: '#e3e9f1', pill: '#0b121c8c' };

const slides = ['Soldan görünüm', 'Sağdan görünüm', 'Yakından görünüm'] as const;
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
  const views = (road ? slides.slice(0, 2) : slides).map((view) => t(view));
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
        <Text style={[s.strong, { color: ink }]}>{t('Yakıt ekle')}</Text>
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
        <Text style={[s.strong, { color: c.text }]}>{t('Km gir')}</Text>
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
  onRecords?: () => void;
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
  /** Set while the driver keeps tracking switched off. */
  onResumeTracking?: () => void;
  onExitPreview?: () => void;
  /** Set while the opening plays, which lands on the tank bar. */
  tankRef?: Ref<ComponentRef<typeof View>>;
};
export function MainScreen({
  name,
  garageImage,
  onRecords,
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
  onResumeTracking,
  onFill,
  onReading,
  onExitPreview,
  tankRef,
}: Props) {
  const c = useColors();
  const { width, height } = useWindowDimensions();
  // Room for the sky above the car. A small phone keeps it for the numbers instead.
  const air = Math.max(8, Math.min(76, (height - 740) * 0.5));
  const [scene, setScene] = useState(savedScene);
  // It also changes by itself, with the weather and the time of day.
  useEffect(() => onSceneChanged(() => setScene(savedScene())), []);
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
  const when =
    day === date(now) ? t('bugün') : day === date(dayBefore(now)) ? t('dün') : (day ?? '');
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
            onPress={onEditCar && (() => expand(!expanded))}
            accessibilityState={onEditCar ? { expanded } : undefined}
            accessibilityLabel={
              onEditCar &&
              name + (switchable ? t(' · Araç değiştir veya düzenle') : t(' · Düzenle'))
            }
            accessibilityRole={onEditCar ? 'button' : undefined}
            onLongPress={onExitPreview}
            disabled={!onExitPreview && !onEditCar}
            accessibilityHint={
              onExitPreview ? t('Sürüş testine dönmek için basılı tut') : undefined
            }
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
              {onEditCar ? (expanded ? '  ⌃' : '  ⌄') : ''}
            </Text>
            {updated && <Text style={[s.small, { color: top.muted }]}>{updated}</Text>}
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Tema seç')}
            accessibilityValue={{ text: t(SCENE_NAMES[savedChoice()]) }}
            onPress={() => setChoosing(true)}
            style={({ pressed }) => [
              s.theme,
              { backgroundColor: top.pill, opacity: pressed ? 0.6 : 1 },
            ]}
          >
            <Icon name="scene" color={top.text} />
          </Pressable>
        </View>
        {expanded && onEditCar && (
          <View style={[s.menu, { backgroundColor: c.panel }]}>
            {(switchable ? vehicles : []).map((v) => (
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
            {onRename && (
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  expand(false);
                  onRename();
                }}
                style={s.all}
              >
                <Text style={[s.strong, { color: c.accent }]}>{t('İsmi düzenle ›')}</Text>
              </Pressable>
            )}
            <Pressable accessibilityRole="button" onPress={onEditCar} style={s.all}>
              <Text style={[s.strong, { color: c.accent }]}>{t('Araç bilgilerini düzenle ›')}</Text>
            </Pressable>
          </View>
        )}
        {fleetNotice && (
          <Pressable
            accessibilityRole="button"
            onPress={onFleet}
            style={[s.pill, s.notice, { backgroundColor: c.panel }]}
          >
            <Text style={[s.strong, { color: c.amber }]}>{fleetNotice} ›</Text>
          </Pressable>
        )}
        <View style={{ marginTop: air }}>
          <Animated.View style={[{ marginHorizontal: road && photo ? -22 : 0 }, carSwipe.style]}>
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
            km === null
              ? t('Yakıt seviyesi bilinmiyor')
              : t('Tahmini menzil yaklaşık {km} km', { km })
          }
          accessibilityHint={t('Yakıt ayrıntısını açar')}
          onPress={onFuel}
          style={({ pressed }) => [s.go, { borderColor: c.line, opacity: pressed ? 0.6 : 1 }]}
        >
          <Text style={[s.text, { flex: 1, color: km === null ? c.text : c.muted }]}>
            {km === null ? t('Yakıt seviyesi bilinmiyor') : t('Tahmini menzil')}
          </Text>
          {km !== null && (
            <Text style={[s.range, { color: low ? c.amber : c.text }]}>
              {number(km)}
              <Text style={[s.unit, { color: low ? c.amber : c.muted }]}> km</Text>
            </Text>
          )}
          <Icon name="next" size={17} color={c.muted} />
        </Pressable>
        {onResumeTracking && <PausedNotice onResume={onResumeTracking} />}
        {fuel === null && (
          <Pressable
            accessibilityRole="button"
            onPress={onEnterLevel}
            style={({ pressed }) => [
              s.level,
              { backgroundColor: c.accent, opacity: pressed ? 0.65 : 1 },
            ]}
          >
            <Text style={[s.strong, { color: c.onAccent }]}>{t('Seviyeyi gir')}</Text>
          </Pressable>
        )}
        <EntryButtons low={low} onFill={onFill} onReading={onReading} />
        {cards}
        {lastTrip && (
          <Pressable
            accessibilityRole="button"
            accessibilityHint={t('Yolculukları açar')}
            onPress={onTrips}
            style={({ pressed }) => [s.last, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Image
              accessible={false}
              source={
                isHighway(lastTrip) ? require('./icons/road.png') : require('./icons/city.png')
              }
              style={{ width: 22, height: 22, tintColor: c.accent }}
            />
            <View style={{ flex: 1 }}>
              <Text style={[s.strong, { color: c.text }]}>{number(lastTrip.distanceKm, 1)} km</Text>
              <Text style={[s.small, { color: c.muted }]}>
                {t('Son yolculuk, {when} {time}', { when, time: clock(lastTrip.startedAt) })}
              </Text>
            </View>
            <Icon name="next" size={17} color={c.muted} />
          </Pressable>
        )}
        <View style={{ marginBottom: 'auto' }} />
        {onRecords && (
          <Pressable
            accessibilityRole="button"
            onPress={onRecords}
            style={[s.all, { alignItems: 'center' }]}
          >
            <Text style={[s.strong, { color: c.accent }]}>{t('Kayıt geçmişi')}</Text>
          </Pressable>
        )}
      </View>
      {choosing && <ScenePicker close={() => setChoosing(false)} />}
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
  pill: {
    minHeight: 44,
    paddingHorizontal: 13,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  /** Over the car, so that opening it doesn't push the page down. */
  menu: {
    position: 'absolute',
    top: 62,
    left: 22,
    right: 22,
    zIndex: 1,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 4,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 6 },
  },
  notice: { alignSelf: 'flex-start', marginTop: 8 },
  theme: {
    width: 44,
    height: 44,
    borderRadius: 22,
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
  range: { fontSize: 27, fontWeight: '600', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  unit: { fontSize: 16, fontWeight: '500', letterSpacing: 0 },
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
    minHeight: 56,
  },
  all: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4 },
  actions: { flexDirection: 'row', gap: 10, paddingTop: 12 },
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
