import { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, Ellipse, LinearGradient, Mask, RadialGradient, Rect, Stop } from 'react-native-svg';
import { bodyTypeOf } from '../db/fleet';
import { GarageImage, savedFinish } from '../garage/GarageScreen';
import { t } from '../i18n';
import { carFacts, type CarFacts } from './carFacts';
import { CarPhoto, drawings } from './CarPhoto';
import { skyFor, skyUnder, type SkyColours } from './carSky';
import { useColors } from './colors';
import { Icon } from './MainScreen';
import { onSceneChanged, savedScene } from './savedScene';
import { SceneBackground } from './SceneBackground';
import type { Road } from './scenes';
import { sideStance } from './stance';
import { StandingCar, STANDING_HEIGHT, WHEELS_UP } from './StandingCar';
import { pressed, Txt } from './tripParts';

const WHITE = '#ffffff';
const LOW = '#ffc56b';
/** Over the lower end of the road, where the sky begins. */
const FADE = 48;
/** The road goes on this far under the car. */
const GROUND = 34;

/** One car of the garage. The one on the main screen stands large on the road of that screen. */
export function CarCard({
  id,
  name,
  main = false,
  state,
  width,
  onPress,
}: {
  id: number;
  name: string;
  main?: boolean;
  /** What it is doing, or what a tap does. */
  state?: string;
  width: number;
  onPress: () => void;
}) {
  const facts = carFacts(id);
  const label = [name, state, facts?.spoken ?? t('Yakıt seviyesi bilinmiyor')];
  const Look = main ? MainCar : OtherCar;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label.filter(Boolean).join(', ')}
      onPress={onPress}
      style={(p) => [s.card, pressed(p)]}
    >
      <Look id={id} name={name} state={state} facts={facts} width={width} />
    </Pressable>
  );
}

type LookProps = {
  id: number;
  name: string;
  state?: string;
  facts: CarFacts | null;
  width: number;
};

function MainCar({ id, name, state, facts, width }: LookProps) {
  const [scene, setScene] = useState(savedScene);
  useEffect(() => onSceneChanged(() => setScene(savedScene())), []);
  const [now] = useState(Date.now);
  const [mirrored, setMirrored] = useState(false);
  const [failed, setFailed] = useState(false);
  const finish = savedFinish(id);
  const photo = !!finish && !failed;
  const road = scene === 'plain' ? undefined : scene;
  const colours = skyUnder(scene, now);
  return (
    <>
      <View style={[s.stage, !road && { backgroundColor: colours[0] }]}>
        {road && (
          <SceneBackground
            scene={road}
            width={width}
            wheels={GROUND + WHEELS_UP}
            side={!photo}
            mirrored={photo && mirrored}
          />
        )}
        {photo ? (
          <GarageImage
            key={finish.id + finish.color}
            finish={finish}
            // Without a road it still stands on the ground, in a plain light.
            road={road ?? 'cloudy'}
            roadWidth={width}
            onMirrored={setMirrored}
            onFailed={() => setFailed(true)}
            fallback={null}
          />
        ) : (
          <Drawn id={id} road={road ?? 'cloudy'} width={width} />
        )}
      </View>
      <View style={s.panel}>
        <Sky colours={colours} fade={FADE} />
        <Title name={name} />
        <Facts facts={facts} />
        {facts && <Level facts={facts} />}
      </View>
      {state && (
        <View style={s.chip}>
          <Txt kind="small" color={WHITE} style={s.strong}>
            {state}
          </Txt>
        </View>
      )}
    </>
  );
}

/** The drawing of its body type, seen from the side. */
export function Drawn({ id, road, width }: { id: number; road: Road; width: number }) {
  const source = drawings[bodyTypeOf(id)];
  const size = Image.resolveAssetSource(source);
  return (
    <StandingCar
      source={source}
      stance={sideStance}
      width={width}
      ratio={size?.width && size.height ? size.height / size.width : 826 / 1903}
      road={road}
      side
    />
  );
}

function OtherCar({ id, name, state, facts, width }: LookProps) {
  const photo = width * 0.6;
  return (
    <View style={s.other}>
      <Sky colours={skyFor(savedFinish(id)?.color)} light />
      <View pointerEvents="none" style={[s.photo, { width: photo, height: photo / 1.5 }]}>
        <CarPhoto carId={id} style={{ width: photo, height: photo / 1.5 }} />
      </View>
      <View>
        <Title name={name} />
        {state && (
          <Txt kind="small" color={WHITE}>
            {state}
          </Txt>
        )}
      </View>
      <Facts facts={facts} below />
    </View>
  );
}

function Title({ name }: { name: string }) {
  return (
    <View style={s.title}>
      <Txt kind="heading" color={WHITE} numberOfLines={2} style={s.flex}>
        {name}
      </Txt>
      <Icon name="next" color={WHITE} size={18} />
    </View>
  );
}

/** The range large, and the fuel beside it, or below it where the car takes the room. */
function Facts({ facts, below = false }: { facts: CarFacts | null; below?: boolean }) {
  if (!facts)
    return (
      <Txt kind="small" color={WHITE} style={below && s.unknown}>
        {t('Yakıt seviyesi bilinmiyor')}
      </Txt>
    );
  const { km, litres, percent, low } = facts;
  return (
    <View style={!below && s.facts}>
      <Txt
        kind="heading"
        color={low ? LOW : WHITE}
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}
        style={s.km}
      >
        {km}
        <Txt kind="small" color={low ? LOW : WHITE}>
          {below ? ' km' : ' km ' + t('menzil')}
        </Txt>
      </Txt>
      <Txt kind="button" color={WHITE} numberOfLines={1} maxFontSizeMultiplier={1.3}>
        {below ? `${t('menzil')} · ${percent}` : `${percent} · ${litres} L`}
      </Txt>
    </View>
  );
}

/** How full the tank is. The percentage above says the same. */
function Level({ facts: { level, low } }: { facts: CarFacts }) {
  return (
    <View style={s.track}>
      <View
        style={[s.level, { width: `${level * 100}%`, backgroundColor: low ? LOW : WHITE }]}
      />
    </View>
  );
}

/** Fills its parent. */
function Sky({
  colours: [high, middle, low],
  fade = 0,
  light = false,
}: {
  colours: SkyColours;
  /** How far down from its top it comes out of what is behind it. */
  fade?: number;
  /** A glow behind the car, so that a dark one stands out, and its shadow. */
  light?: boolean;
}) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const { width, height } = size;
  // Its own names, as a browser would share them between all pictures.
  const key = [high, low, width, height].join('').replace(/[#.]/g, '');
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={(e) => setSize(e.nativeEvent.layout)}
    >
      {height > 0 && (
        <Svg width={width} height={height}>
          <Defs>
            <LinearGradient id={'sky' + key} x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={high} />
              <Stop offset="0.6" stopColor={middle} />
              <Stop offset="1" stopColor={low} />
            </LinearGradient>
            <LinearGradient id={'out' + key} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={WHITE} stopOpacity={fade ? 0 : 1} />
              <Stop offset={fade / height} stopColor={WHITE} stopOpacity={1} />
            </LinearGradient>
            <Mask
              id={'mask' + key}
              x="0"
              y="0"
              width={width}
              height={height}
              maskUnits="userSpaceOnUse"
            >
              <Rect width={width} height={height} fill={`url(#out${key})`} />
            </Mask>
            <RadialGradient id={'glow' + key}>
              <Stop offset="0" stopColor={WHITE} stopOpacity={0.3} />
              <Stop offset="1" stopColor={WHITE} stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id={'shadow' + key}>
              <Stop offset="0" stopColor="#000000" stopOpacity={0.55} />
              <Stop offset="1" stopColor="#000000" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect
            width={width}
            height={height}
            fill={`url(#sky${key})`}
            mask={fade ? `url(#mask${key})` : undefined}
          />
          {light && (
            <>
              <Ellipse
                cx={width * 0.7}
                cy={height * 0.55}
                rx={width * 0.42}
                ry={height * 0.6}
                fill={`url(#glow${key})`}
              />
              <Ellipse
                cx={width * 0.7}
                cy={height - 27}
                rx={width * 0.3}
                ry={15}
                fill={`url(#shadow${key})`}
              />
            </>
          )}
        </Svg>
      )}
    </View>
  );
}

/** What else the garage offers, in the shape of its cards. */
export function GarageRow({
  icon,
  label,
  accent = false,
  onPress,
}: {
  icon: 'plus' | 'car';
  label: string;
  accent?: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={(p) => [s.row, { backgroundColor: c.panel }, pressed(p)]}
    >
      <View style={[s.round, { backgroundColor: accent ? c.accent : c.bg }]}>
        <Icon name={icon} color={accent ? c.onAccent : c.accent} size={22} />
      </View>
      <Txt kind="button" color={c.text} style={s.flex}>
        {label}
      </Txt>
      <Icon name="next" color={c.muted} size={18} />
    </Pressable>
  );
}

/** A removed car, faded, and the way to bring it back. */
export function RemovedCar({
  id,
  name,
  onPress,
}: {
  id: number;
  name: string;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${t('Geri getir')}`}
      onPress={onPress}
      style={(p) => [s.row, { backgroundColor: c.panel }, pressed(p)]}
    >
      <View style={s.faded}>
        <CarPhoto carId={id} style={s.small} />
      </View>
      <Txt kind="button" color={c.text} style={s.flex}>
        {name}
      </Txt>
      <View style={[s.pill, { backgroundColor: c.bg }]}>
        <Txt kind="small" color={c.accent} style={s.strong}>
          {t('Geri getir')}
        </Txt>
      </View>
    </Pressable>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  strong: { fontWeight: '600' },
  card: { borderRadius: 28, overflow: 'hidden' },
  stage: {
    height: STANDING_HEIGHT + GROUND - 14,
    justifyContent: 'flex-end',
    paddingBottom: GROUND,
    overflow: 'hidden',
  },
  panel: { marginTop: -FADE, paddingTop: FADE - 4, paddingHorizontal: 20, paddingBottom: 18 },
  title: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  facts: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  km: { fontSize: 34, lineHeight: 42, fontVariant: ['tabular-nums'] },
  unknown: { maxWidth: '45%' },
  track: { height: 6, borderRadius: 3, marginTop: 8, backgroundColor: '#ffffff33' },
  level: { height: 6, borderRadius: 3 },
  chip: {
    position: 'absolute',
    top: 14,
    left: 14,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 15,
    backgroundColor: '#0b121c8c',
  },
  other: {
    minHeight: 164,
    paddingHorizontal: 20,
    paddingVertical: 16,
    justifyContent: 'space-between',
  },
  photo: { position: 'absolute', right: 2, bottom: -2 },
  row: {
    minHeight: 68,
    borderRadius: 28,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  small: { width: 84, height: 56 },
  faded: { opacity: 0.6 },
  pill: { minHeight: 36, borderRadius: 18, paddingHorizontal: 14, justifyContent: 'center' },
});
