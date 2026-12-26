import { type ComponentRef, useEffect, useEffectEvent, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  AppState,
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
import { arrived, pumped, rangeDropped } from '../haptics';
import { useColors } from './colors';
import { tankDisplay } from './main';
import { tutorialButtons } from './pages';
import { TankBar } from './TankBar';
import { number } from './trips';
import {
  driveShare,
  driveTicks,
  driveTo,
  exampleFuel,
  fillTicks,
  pumpedByVoice,
  STATION,
  stepDone,
  turnedOnRoad,
} from './tutorialExample';
import { TutorialPump } from './TutorialPump';
import { TutorialRoad, type RoadHandle } from './TutorialRoad';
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
  return own ? <Story {...own} reopened={reopened} onLeave={onLeave} /> : null;
}

function Story({
  car,
  finish,
  reopened,
  onLeave,
}: NonNullable<ReturnType<typeof readCar>> & { reopened: boolean; onLeave: () => void }) {
  const c = useColors();
  const compact = useWindowDimensions().height < 700;
  const reduced = useReducedMotion();
  const saved = useSavedPhoto(finish);
  const [broken, setBroken] = useState(false);
  const photo = broken ? undefined : saved;
  const feel = useHapticQueue();

  const [step, setStep] = useState(0);
  const [at, setAt] = useState(0);
  const atNow = useRef(0); // also between two renders
  const [poured, setPoured] = useState(STATION);
  const pouredNow = useRef(STATION);
  const [pumping, setPumping] = useState(false);
  const [held, setHeld] = useState(false);
  const share = step === 0 ? driveShare(at) : poured;
  const fuel = exampleFuel(car, share);
  const done = stepDone(step, at, poured);
  const { skip, button } = tutorialButtons(step, reopened);
  // Taken once, so that the widget's time stands still.
  const [content] = useState(() => exampleWidget(car, Date.now()));

  const drive = (to: number) => {
    const before = atNow.current;
    const next = driveTo(before, to);
    if (next === before) return;
    atNow.current = next;
    setAt(next);
    feel(driveTicks(before, next), rangeDropped);
    if (next < 1) return;
    feel(1, arrived);
    // After the road's new value, which VoiceOver reads by itself.
    AccessibilityInfo.announceForAccessibilityWithOptions('İstasyona vardın', { queue: true });
  };
  const pour = (to: number) => {
    const before = pouredNow.current;
    if (to <= before) return;
    pouredNow.current = to;
    setPoured(to);
    for (const tick of fillTicks(before, to)) feel(1, () => pumped(tick));
  };
  const pourByVoice = () => {
    if (pouredNow.current >= 1) return;
    const to = pumpedByVoice(pouredNow.current);
    pour(to);
    const next = exampleFuel(car, to);
    AccessibilityInfo.announceForAccessibilityWithOptions(
      [
        next.full ? 'Depo doldu' : null,
        tankDisplay(next.litres, car.tankLitres, !next.full).label,
        next.level,
        'tahmini menzil yaklaşık ' + number(next.km) + ' km',
      ]
        .filter(Boolean)
        .join(', '),
      { queue: true },
    );
  };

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
    setHeld(false);
    scroll.current?.scrollTo({ y: 0, animated: false });
    setStep(step + 1);
  };
  const steppedAt = useRef(0);
  const next = () => {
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
              const inRoot = (p: Place) => ({ ...p, x: p.x - origin.x, y: p.y - origin.y });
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

  return (
    <View ref={root} collapsable={false} style={[s.fill, { backgroundColor: c.bg }]}>
      <SafeAreaView style={s.fill}>
        <StatusBar style="auto" />
        <View style={s.top}>
          <View accessible accessibilityLabel={'Adım ' + (step + 1) + ' / 3'} style={s.marks}>
            {STEPS.map((_, i) => (
              <View
                key={i}
                style={[s.stepMark, { backgroundColor: i <= step ? c.text : c.line }]}
              />
            ))}
          </View>
          <Text
            maxFontSizeMultiplier={1.7}
            style={[s.mark, { color: c.muted, borderColor: c.line }]}
          >
            Örnek
          </Text>
          <Pressable accessibilityRole="button" onPress={onLeave} style={s.skip}>
            <Text maxFontSizeMultiplier={1.7} style={[s.strong, { color: c.muted }]}>
              {skip}
            </Text>
          </Pressable>
        </View>
        <ScrollView
          ref={scroll}
          alwaysBounceVertical={false}
          scrollEnabled={!held && !pumping && !flight}
          contentContainerStyle={s.content}
        >
          <Text
            ref={title}
            accessibilityRole="header"
            maxFontSizeMultiplier={1.7}
            style={[s.title, compact && s.titleCompact, { color: c.text }]}
          >
            {STEPS[step].title}
          </Text>
          {/* Larger than this, the longest words break on a narrow iPhone. */}
          <Text maxFontSizeMultiplier={2.3} style={[s.text, { color: c.muted }]}>
            {STEPS[step].text}
          </Text>
          {step === 2 ? (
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
          ) : (
            <>
              <View style={s.range}>
                <View
                  accessible
                  accessibilityLabel={'Tahmini menzil yaklaşık ' + number(fuel.km) + ' km'}
                >
                  <Text style={[s.small, { color: c.muted }]}>Tahmini menzil</Text>
                  <View ref={range} collapsable={false}>
                    <Text
                      maxFontSizeMultiplier={1.5}
                      style={[
                        s.number,
                        compact && s.numberCompact,
                        { color: fuel.low ? c.amber : c.text },
                      ]}
                    >
                      ~{number(fuel.km)}
                      <Text style={s.unit}> km</Text>
                    </Text>
                  </View>
                </View>
                <Text
                  maxFontSizeMultiplier={1.5}
                  style={[s.level, { color: fuel.full ? c.accent : c.muted }]}
                >
                  {fuel.level}
                </Text>
              </View>
              <TutorialRoad
                ref={road}
                bodyType={car.bodyType}
                name={car.name}
                photo={photo}
                at={at}
                km={fuel.km}
                still={reduced !== false}
                pouring={step === 1 && (pumping || (poured > STATION && !fuel.full))}
                onDrive={step === 0 ? drive : undefined}
                onSideways={setHeld}
                onPhotoError={() => setBroken(true)}
              />
              <TankBar
                litres={fuel.litres}
                capacity={car.tankLitres}
                low={fuel.low}
                estimated={!fuel.full}
                standing
                reduced={reduced}
                onSideways={setHeld}
              />
              <View style={s.act}>
                {step === 0 ? (
                  <Text style={[s.hint, { color: done ? c.accent : c.muted }]}>
                    {done ? 'İstasyona vardın' : 'Arabayı istasyona sürükle'}
                  </Text>
                ) : (
                  <TutorialPump
                    full={fuel.full}
                    level={() => pouredNow.current}
                    onPour={pour}
                    onHold={setPumping}
                    onVoice={pourByVoice}
                  />
                )}
              </View>
            </>
          )}
        </ScrollView>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled: !done }}
          disabled={!done}
          onPress={next}
          style={({ pressed }) => [
            s.button,
            {
              backgroundColor: done ? c.accent : c.panel,
              opacity: pressed || !done ? 0.65 : 1,
            },
          ]}
        >
          <Text style={[s.strong, { color: done ? c.onAccent : c.muted }]}>{button}</Text>
        </Pressable>
      </SafeAreaView>
      {typeof flight === 'object' && (
        <TutorialFlight
          {...flight}
          content={content}
          bodyType={car.bodyType}
          photo={photo}
          turns={turnedOnRoad(photo?.stance)}
          onDone={() => setFlight(undefined)}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
  },
  marks: { flexDirection: 'row', gap: 5, minWidth: 88 },
  stepMark: { width: 26, height: 5, borderRadius: 3 },
  mark: {
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 11,
    paddingVertical: 3,
    fontSize: 13,
  },
  skip: { minHeight: 44, minWidth: 88, justifyContent: 'center', alignItems: 'flex-end' },
  content: { flexGrow: 1, paddingHorizontal: 22, paddingTop: 8 },
  title: { fontSize: 31, fontWeight: '700', letterSpacing: -1 },
  titleCompact: { fontSize: 26 },
  text: { fontSize: 16, lineHeight: 22, marginTop: 6 },
  // The bar needs the whole width for its percentage, so the certainty stands beside the range.
  range: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  small: { fontSize: 13, lineHeight: 18 },
  number: { fontSize: 60, fontWeight: '600', letterSpacing: -2, fontVariant: ['tabular-nums'] },
  numberCompact: { fontSize: 44 },
  unit: { fontSize: 20, fontWeight: '500', letterSpacing: 0 },
  level: { fontSize: 15, lineHeight: 21, fontWeight: '600', marginBottom: 8 },
  act: { minHeight: 60, justifyContent: 'center', marginVertical: 8 },
  hint: { fontSize: 15, lineHeight: 21, fontWeight: '600', textAlign: 'center' },
  strong: { fontSize: 15, lineHeight: 21, fontWeight: '600', textAlign: 'center' },
  button: {
    minHeight: 52,
    borderRadius: 26,
    marginHorizontal: 22,
    marginVertical: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
