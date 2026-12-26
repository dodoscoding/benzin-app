import { type ComponentRef, useEffect, useEffectEvent, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  AppState,
  Image,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { readHistory } from '../db/history';
import { savedFinish, useSavedPhoto } from '../garage/GarageScreen';
import { movingParts } from '../garage/movingParts';
import { arrived, pumped, rangeDropped } from '../haptics';
import { dark, DarkOnly } from './colors';
import { HoldButton } from './HoldButton';
import { tankDisplay } from './main';
import { tutorialButtons } from './pages';
import { type Drive, driveOn, stationLight, TRIP } from './roadTrip';
import { standingBox, WHEELS_UP } from './StandingCar';
import { isMirrored, sideStance } from './stance';
import { TankBar } from './TankBar';
import { number } from './trips';
import {
  driveShare,
  driveTicks,
  drivenByVoice,
  exampleFuel,
  fillTicks,
  filledShare,
  pumpedByVoice,
  STATION,
  stepDone,
} from './tutorialExample';
import {
  DRAWINGS,
  ROAD_BELOW_WHEELS,
  RoadCar,
  type RoadHandle,
  RoadScene,
  skyAt,
  TitleShade,
} from './TutorialRoad';
import { TutorialFlight, TutorialWidget, type Leg } from './TutorialWidget';
import { useHapticQueue } from './useHapticQueue';
import { useReducedMotion } from './useReducedMotion';
import { exampleWidget, flightFrom, type Place } from './widgetExample';

const STEPS = [
  { title: 'Sen sadece sür.', text: 'Yol aldıkça menzilin azalır.' },
  { title: 'Benzin alınca gir.', text: 'Depoyu doldurunca tahmin kesinleşir.' },
  { title: 'Çıkmadan önce bak.', text: "Menzilin ana ekranındaki widget'ta." },
];

/** The car the tutorial is told with, read once. */
function readCar() {
  try {
    const car = readHistory()?.car;
    return car && { car, finish: savedFinish() };
  } catch (e) {
    console.error('Car not read', e);
  }
}

/** One story in three steps with the driver's own car and made-up fuel. Nothing is saved. */
export function Tutorial({
  reopened,
  onLeave,
}: {
  /** Opened again from the main screen. */
  reopened: boolean;
  onLeave: () => void;
}) {
  const [own] = useState(readCar);
  const leave = useEffectEvent(onLeave);
  // Without a car there is no story: go where the app would open.
  useEffect(() => {
    if (!own) leave();
  }, [own]);
  return own ? (
    <DarkOnly value>
      <Story {...own} reopened={reopened} onLeave={onLeave} />
    </DarkOnly>
  ) : null;
}

function Story({
  car,
  finish,
  reopened,
  onLeave,
}: NonNullable<ReturnType<typeof readCar>> & {
  reopened: boolean;
  onLeave: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const compact = height < 700;
  const reduced = useReducedMotion();
  const saved = useSavedPhoto(finish);
  const [broken, setBroken] = useState(false);
  const photo = broken ? undefined : saved;
  const feel = useHapticQueue();

  const parts = photo ? movingParts(finish?.id) : undefined;

  const [step, setStep] = useState(0);
  const [drive, setDrive] = useState<Drive>({ s: 0, v: 0 });
  const driveNow = useRef(drive); // also between two renders
  const [poured, setPoured] = useState(STATION);
  const pouredNow = useRef(STATION);
  const [held, setHeld] = useState(false);
  const at = drive.s / TRIP;
  const share = step === 0 ? driveShare(at) : poured;
  const fuel = exampleFuel(car, share);
  const done = stepDone(step, at, poured);
  const { skip, button } = tutorialButtons(step, reopened);
  // Taken once, so that the widget's time stands still.
  const [content] = useState(() => exampleWidget(car, Date.now()));

  const announce = (text: string) =>
    AccessibilityInfo.announceForAccessibilityWithOptions(text, {
      queue: true,
    });
  const announceFuel = (next: ReturnType<typeof exampleFuel>) =>
    announce(
      [
        next.full ? 'Depo doldu' : null,
        tankDisplay(next.litres, car.tankLitres, !next.full).label,
        next.level,
        'tahmini menzil yaklaşık ' + number(next.km) + ' km',
      ]
        .filter(Boolean)
        .join(', '),
    );

  const move = (next: Drive) => {
    const before = driveNow.current.s / TRIP;
    const after = next.s / TRIP;
    driveNow.current = next;
    setDrive(next);
    feel(driveTicks(before, after), rangeDropped);
    if (after < 1 || before >= 1) return;
    feel(1, arrived);
    announce('İstasyona vardın');
  };
  // One loop drives while the car is on the move.
  const driving = useRef(false); // the button is held
  const frame = useRef(0);
  const stopDriving = () => {
    cancelAnimationFrame(frame.current);
    frame.current = 0;
  };
  const startDriving = () => {
    if (frame.current) return;
    let last: number | undefined;
    const tick = (ms: number) => {
      const dt = last === undefined ? 1 / 60 : Math.min(0.1, (ms - last) / 1000);
      last = ms;
      const next = driveOn(driveNow.current, driving.current, dt);
      move(next);
      const moving = next.v > 0 || (driving.current && next.s < TRIP);
      frame.current = moving ? requestAnimationFrame(tick) : 0;
    };
    frame.current = requestAnimationFrame(tick);
  };
  const holdDrive = (down: boolean) => {
    driving.current = down;
    setHeld(down);
    if (down) startDriving();
  };
  const driveByVoice = () => {
    const before = driveNow.current.s / TRIP;
    if (before >= 1) return;
    const to = drivenByVoice(before);
    stopDriving();
    announceFuel(exampleFuel(car, driveShare(to)));
    move({ s: to * TRIP, v: 0 });
  };

  const pour = (to: number) => {
    const before = pouredNow.current;
    if (to <= before) return;
    pouredNow.current = to;
    setPoured(to);
    for (const tick of fillTicks(before, to)) feel(1, () => pumped(tick));
  };
  // The level and the time when the button was pressed.
  const pumpRun = useRef<{
    from: number;
    since: number;
    timer?: ReturnType<typeof setInterval>;
  }>(null);
  const holdPump = (down: boolean) => {
    setHeld(down);
    const run = pumpRun.current;
    if (run) {
      clearInterval(run.timer);
      pumpRun.current = null;
      pour(filledShare(run.from, Date.now() - run.since));
    }
    if (!down) return;
    const next: NonNullable<typeof pumpRun.current> = {
      from: pouredNow.current,
      since: Date.now(),
    };
    // The clock says how much went in, so a late timer loses no fuel.
    next.timer = setInterval(() => pour(filledShare(next.from, Date.now() - next.since)), 50);
    pumpRun.current = next;
  };
  const pourByVoice = () => {
    if (pouredNow.current >= 1) return;
    const to = pumpedByVoice(pouredNow.current);
    pour(to);
    announceFuel(exampleFuel(car, to));
  };
  useEffect(() => {
    // Nothing drives on in the background.
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') return;
      stopDriving();
      driveNow.current = { ...driveNow.current, v: 0 };
      setDrive(driveNow.current);
    });
    return () => {
      appState.remove();
      stopDriving();
      clearInterval(pumpRun.current?.timer);
    };
  }, []);

  // The flight into the widget: waiting until both ends are measured, gone once it is over.
  const [flight, setFlight] = useState<'waiting' | { car: Leg; range: Leg }>();
  const root = useRef<ComponentRef<typeof View>>(null);
  const road = useRef<RoadHandle>(null);
  const range = useRef<ComponentRef<typeof View>>(null);
  const carTarget = useRef<ComponentRef<typeof View>>(null);
  const rangeTarget = useRef<ComponentRef<typeof View>>(null);
  const from = useRef<{ car?: Place; range?: Place }>({});
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);

  const measure = (view: ComponentRef<typeof View> | null, found: (place: Place) => void) =>
    view?.measureInWindow((x, y, width, height) => found({ x, y, width, height }));
  const unanswered = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(unanswered.current), []);
  const advance = () => {
    stopDriving();
    setHeld(false);
    scroll.current?.scrollTo({ y: 0, animated: false });
    setStep(step + 1);
  };
  const steppedAt = useRef(0);
  // When "Sonraki" took the held button's place.
  const readyAt = useRef(0);
  useEffect(() => {
    if (done) readyAt.current = Date.now();
  }, [done, step]);
  const next = () => {
    // A tap that was meant for the held button doesn't count.
    if (step < 2 && Date.now() - readyAt.current < 500) return;
    // The button stays in place, so the second tap of a quick two would skip the next step too.
    if (Date.now() - steppedAt.current < 600) return;
    if (step === 2) return onLeave();
    steppedAt.current = Date.now();
    if (step !== 1 || reduced !== false) return advance();
    // The road must still be there when it is measured, and the answer may come later.
    from.current = {};
    let gone = false;
    const go = () => {
      if (gone) return;
      gone = true;
      clearTimeout(unanswered.current);
      setFlight('waiting');
      advance();
    };
    const found = (what: 'car' | 'range') => (place: Place) => {
      from.current[what] = place;
      if (from.current.car && from.current.range) go();
    };
    unanswered.current = setTimeout(go, 150);
    road.current?.measureCar(found('car'));
    measure(range.current, found('range'));
  };
  const takeOff = () =>
    requestAnimationFrame(() =>
      measure(root.current, (origin) =>
        measure(carTarget.current, (carTo) =>
          measure(rangeTarget.current, (rangeTo) => {
            const leg = (start: Place | undefined, end: Place): Leg | undefined => {
              if (!start || !flightFrom(start, end)) return undefined;
              const inRoot = (p: Place) => ({
                ...p,
                x: p.x - origin.x,
                y: p.y - origin.y,
              });
              return { from: inRoot(start), to: inRoot(end) };
            };
            const legs = {
              car: leg(from.current.car, carTo),
              range: leg(from.current.range, rangeTo),
            };
            setFlight((now) =>
              now === 'waiting' && legs.car && legs.range
                ? { car: legs.car, range: legs.range }
                : undefined,
            );
          }),
        ),
      ),
    );
  // Whatever happens to the flight, the widget gets its car and range.
  useEffect(() => {
    if (step !== 2) return;
    const land = () => setFlight(undefined);
    const late = setTimeout(land, 1800);
    const appState = AppState.addEventListener('change', (state) => {
      if (state !== 'active') land();
    });
    return () => {
      clearTimeout(late);
      appState.remove();
    };
  }, [step]);

  const title = useRef<ComponentRef<typeof Text>>(null);
  useEffect(() => {
    // VoiceOver picks its own first element when a page appears, so this comes just after.
    const timer = setTimeout(() => {
      if (title.current) AccessibilityInfo.sendAccessibilityEvent(title.current, 'focus');
    }, 100);
    return () => clearTimeout(timer);
  }, [step]);

  // Where the car and the range stand, above the deck.
  const side = !photo;
  const box = standingBox(
    photo?.stance ?? sideStance,
    width,
    photo ? 2 / 3 : DRAWINGS[car.bodyType].aspect,
    side,
  );
  const km = '~' + number(fuel.km);
  const digits =
    width * (compact ? 0.2 : 0.275) * (km.length >= 5 ? Math.min(1, 4.5 / km.length) : 1);
  const roof = box.top + (side ? 0 : parts ? parts.roof / 400 : 0.16) * box.height;
  // The digits' baseline is a little behind the roof.
  const headroom = Math.max(0, BASELINE * digits - roof);
  // Below the car: the rest of the road's picture, or less where room is short.
  const below = compact ? 24 : ROAD_BELOW_WHEELS * Math.max(1, width / 402) - WHEELS_UP;
  const lit = stationLight(drive.s);

  // In step 3 the road gives way to a home screen.
  const [home] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (step !== 2) return;
    Animated.timing(home, {
      toValue: 1,
      duration: 800,
      useNativeDriver: true,
    }).start();
  }, [step, home]);
  const [deck, setDeck] = useState(0);
  const [roadDeck, setRoadDeck] = useState(0);

  return (
    <View ref={root} collapsable={false} style={[s.fill, { backgroundColor: dark.bg }]}>
      {/* Behind the status bar, as on the road below it. */}
      <View style={[s.sky, { backgroundColor: skyAt(at) }]} />
      {step === 2 && (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: home }]}>
          <Image
            accessible={false}
            source={require('./scenes/night-bare.jpg')}
            blurRadius={18}
            style={s.wallpaper}
          />
          <View style={[StyleSheet.absoluteFill, s.veil]} />
        </Animated.View>
      )}
      <SafeAreaView style={s.fill}>
        <StatusBar style="light" />
        <View style={s.top}>
          <View accessible accessibilityLabel={'Adım ' + (step + 1) + ' / 3'} style={s.marks}>
            {STEPS.map((_, i) => (
              <View
                key={i}
                style={[s.stepMark, { backgroundColor: i <= step ? dark.text : '#ffffff44' }]}
              />
            ))}
          </View>
          <Text maxFontSizeMultiplier={1.7} style={s.mark}>
            Örnek
          </Text>
          <Pressable accessibilityRole="button" onPress={onLeave} style={s.skip}>
            <Text maxFontSizeMultiplier={1.7} style={[s.strong, s.faint]}>
              {skip}
            </Text>
          </Pressable>
        </View>
        <ScrollView
          ref={scroll}
          alwaysBounceVertical={false}
          scrollEnabled={!held && !flight}
          // The sky goes on behind the top row.
          style={s.scroll}
          contentContainerStyle={s.content}
        >
          {/* Stays through step 3, where it fades into the wallpaper. */}
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              {
                opacity: home.interpolate({
                  inputRange: [0, 1],
                  outputRange: [1, 0],
                }),
                // The deck is lower in step 3, and the road stays where it was.
                transform: [{ translateY: step === 2 ? deck - roadDeck : 0 }],
              },
            ]}
          >
            <RoadScene
              width={width}
              wheels={below + WHEELS_UP}
              side={side}
              mirrored={!!photo && isMirrored(photo.stance)}
              s={drive.s}
              v={drive.v}
              still={reduced !== false}
              litres={step === 0 ? undefined : number((poured - STATION) * car.tankLitres, 1)}
              lamps={side || !!parts}
            />
          </Animated.View>
          <View style={s.words}>
            <View pointerEvents="none" style={[s.shade, { opacity: step === 2 ? 0 : lit }]}>
              <TitleShade height={SHADE} />
            </View>
            <Text
              ref={title}
              accessibilityRole="header"
              maxFontSizeMultiplier={1.7}
              style={[s.title, compact && s.titleCompact]}
            >
              {STEPS[step].title}
            </Text>
            {/* Larger than this, the longest words break on a narrow iPhone. */}
            <Text maxFontSizeMultiplier={2.3} style={s.text}>
              {STEPS[step].text}
            </Text>
          </View>
          {step === 2 ? (
            <View style={s.widget}>
              <TutorialWidget
                content={content}
                bodyType={car.bodyType}
                photo={photo}
                arriving={!!flight}
                carRef={carTarget}
                rangeRef={rangeTarget}
                onLaidOut={takeOff}
                onPhotoError={() => setBroken(true)}
              />
            </View>
          ) : (
            <View style={[s.stage, { paddingTop: headroom, paddingBottom: below }]}>
              <View
                accessible
                accessibilityLabel={'Tahmini menzil yaklaşık ' + number(fuel.km) + ' km'}
                style={[s.digits, { top: headroom + roof - BASELINE * digits }]}
              >
                <View ref={range} collapsable={false} style={s.baseline}>
                  <Text
                    allowFontScaling={false}
                    style={[
                      s.number,
                      {
                        fontSize: digits,
                        lineHeight: digits,
                        letterSpacing: -0.05 * digits,
                        // Stretched like the main screen's digits, which takes no room by itself.
                        marginHorizontal: km.length * digits * 0.035,
                        color: fuel.low ? dark.amber : dark.text,
                      },
                    ]}
                  >
                    {km}
                  </Text>
                  <Text
                    allowFontScaling={false}
                    style={[
                      s.unit,
                      {
                        fontSize: 0.24 * digits,
                        marginLeft: 0.04 * digits,
                        // Raised, so that the roof doesn't cover it.
                        transform: [{ translateY: -0.12 * digits }],
                        color: fuel.low ? dark.amber : dark.text,
                      },
                    ]}
                  >
                    km
                  </Text>
                </View>
              </View>
              <RoadCar
                ref={road}
                width={width}
                bodyType={car.bodyType}
                name={car.name}
                photo={photo}
                parts={parts}
                s={drive.s}
                v={drive.v}
                still={reduced !== false}
                full={fuel.full}
                onPhotoError={() => setBroken(true)}
              />
            </View>
          )}
        </ScrollView>
        <View
          onLayout={(e) => {
            const tall = e.nativeEvent.layout.height;
            if (step < 2) setRoadDeck(tall);
            setDeck(tall);
          }}
          style={[s.deck, step < 2 && { backgroundColor: dark.bg }]}
        >
          {step < 2 && (
            <>
              <TankBar
                litres={fuel.litres}
                capacity={car.tankLitres}
                low={fuel.low}
                estimated={!fuel.full}
                standing
                reduced={reduced}
                onSideways={setHeld}
              />
              <View style={s.amounts}>
                <Text style={s.amount}>{number(fuel.litres, 1) + ' L kaldı'}</Text>
                <Text style={[s.amount, { color: fuel.full ? dark.accent : dark.muted }]}>
                  {fuel.level}
                </Text>
              </View>
            </>
          )}
          {step < 2 && !done ? (
            <HoldButton
              key={step}
              label={step === 0 ? 'Sürmek için basılı tut' : 'Doldurmak için basılı tut'}
              progress={step === 0 ? at : (poured - STATION) / (1 - STATION)}
              onHold={step === 0 ? holdDrive : holdPump}
              onVoice={step === 0 ? driveByVoice : pourByVoice}
              accessibilityLabel={step === 0 ? 'Arabayı sür' : 'Depoyu doldur'}
              accessibilityHint={
                step === 0 ? 'Yolun dörtte birini sürer' : 'Deponun dörtte birini ekler'
              }
            />
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={next}
              style={({ pressed }) => [s.button, { opacity: pressed ? 0.65 : 1 }]}
            >
              <Text style={[s.strong, { color: dark.onAccent }]}>{button}</Text>
            </Pressable>
          )}
        </View>
      </SafeAreaView>
      {typeof flight === 'object' && (
        <TutorialFlight
          {...flight}
          content={content}
          bodyType={car.bodyType}
          photo={photo}
          onDone={() => setFlight(undefined)}
        />
      )}
    </View>
  );
}

/** The digits' baseline as a share of their size; the roof hides a little of what is above it. */
const BASELINE = 0.82;
/** The shade behind the title reaches up over the top row. */
const SHADE = 240;

const s = StyleSheet.create({
  fill: { flex: 1 },
  wallpaper: { width: '100%', height: '100%' },
  sky: { position: 'absolute', left: 0, right: 0, top: 0, height: '50%' },
  veil: { backgroundColor: '#0004' },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    zIndex: 1,
  },
  marks: { flexDirection: 'row', gap: 5, minWidth: 88 },
  stepMark: { width: 26, height: 5, borderRadius: 3 },
  mark: {
    borderWidth: 1,
    borderColor: '#ffffff55',
    borderRadius: 20,
    paddingHorizontal: 11,
    paddingVertical: 3,
    fontSize: 13,
    color: '#ffffffcc',
  },
  skip: {
    minHeight: 44,
    minWidth: 88,
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  faint: { color: '#ffffffcc' },
  scroll: { overflow: 'visible' },
  content: { flexGrow: 1 },
  words: { paddingHorizontal: 22, paddingTop: 4, zIndex: 1 },
  shade: { position: 'absolute', left: 0, right: 0, bottom: -24 },
  title: {
    fontSize: 31,
    fontWeight: '700',
    letterSpacing: -1,
    color: dark.text,
  },
  titleCompact: { fontSize: 26 },
  text: { fontSize: 16, lineHeight: 22, marginTop: 6, color: '#ffffffd0' },
  widget: { flexGrow: 1, paddingHorizontal: 22 },
  stage: { marginTop: 'auto' },
  digits: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  baseline: { flexDirection: 'row', alignItems: 'baseline' },
  number: {
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    transform: [{ scaleX: 1.13 }],
    // Keeps it readable before the lit station.
    textShadowColor: '#000000a0',
    textShadowRadius: 18,
  },
  unit: { fontWeight: '600', opacity: 0.85 },
  deck: { paddingHorizontal: 22, paddingVertical: 8, gap: 8 },
  amounts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  amount: { fontSize: 15, lineHeight: 21, fontWeight: '600', color: dark.text },
  strong: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
    textAlign: 'center',
  },
  button: {
    minHeight: 52,
    borderRadius: 26,
    backgroundColor: dark.accent,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
