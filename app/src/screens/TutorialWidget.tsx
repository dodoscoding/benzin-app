import { type ComponentRef, type Ref, useEffect, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, useColorScheme, View } from 'react-native';
import type { BodyType } from '../db/rules';
import type { WidgetContent } from '../widget/widgetContent';
import { useColors, useScenery } from './colors';
import { Star } from './Star';
import { DRAWINGS } from './TutorialRoad';
import { flightFrom, type Place } from './widgetExample';

// The real widget's own pictures of the drawn cars.
const pictures = {
  sedan: {
    light: require('../widget/cars/sedan-full-light.png'),
    dark: require('../widget/cars/sedan-full-dark.png'),
    low: require('../widget/cars/sedan-low.png'),
  },
  hatchback: {
    light: require('../widget/cars/hatchback-full-light.png'),
    dark: require('../widget/cars/hatchback-full-dark.png'),
    low: require('../widget/cars/hatchback-low.png'),
  },
  suv: {
    light: require('../widget/cars/suv-full-light.png'),
    dark: require('../widget/cars/suv-full-dark.png'),
    low: require('../widget/cars/suv-low.png'),
  },
};

/** The car in the widget: the garage photo as it is, or the body type's full picture. */
function useWidgetPicture(bodyType: BodyType, low: boolean, photo?: { uri: string }) {
  const theme = useColorScheme() === 'dark' ? 'dark' : 'light';
  return photo
    ? { source: { uri: photo.uri }, aspect: 2 / 3 }
    : { source: pictures[bodyType][low ? 'low' : theme], aspect: DRAWINGS[bodyType].aspect };
}

function WidgetRange({ content }: { content: WidgetContent }) {
  const c = useColors();
  const color = content.low ? c.amber : c.text;
  return (
    <View style={s.baseline}>
      <Text
        allowFontScaling={false}
        // Stretched like the main screen's digits, which takes no room by itself.
        style={[s.range, { color, marginHorizontal: content.range.length * 38 * 0.06 }]}
      >
        {content.range}
      </Text>
      <Text allowFontScaling={false} style={[s.km, { color }]}>
        km
      </Text>
    </View>
  );
}

type ViewRef = Ref<ComponentRef<typeof View>>;

/**
 * A home screen with the widget of widget/FuelWidget.tsx, rebuilt here. Like the real one, its text
 * has one size.
 */
export function TutorialWidget({
  content,
  bodyType,
  photo,
  arriving,
  carRef,
  rangeRef,
  onLaidOut,
  onPhotoError,
}: {
  content: WidgetContent;
  bodyType: BodyType;
  photo?: { uri: string };
  /** The car and the range are still on their way, so their places are empty. */
  arriving: boolean;
  carRef: ViewRef;
  rangeRef: ViewRef;
  /** The places for the car and the range can be measured. */
  onLaidOut: () => void;
  onPhotoError: () => void;
}) {
  const c = useColors();
  const scenery = useScenery();
  const { source, aspect } = useWidgetPicture(bodyType, content.low, photo);
  const [width, setWidth] = useState(0);
  // Narrower on a small iPhone, so that the range doesn't reach under the car.
  const car = { width: Math.min(158, Math.round(width * 0.44)), height: 0 };
  car.height = car.width * aspect;
  const [shown] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(shown, { toValue: 1, duration: 450, useNativeDriver: true }).start();
  }, [shown]);
  useEffect(() => {
    if (width) onLaidOut();
    // Once, when the width is known.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width]);

  return (
    <View style={s.play}>
      <View style={s.stage}>
        <Animated.View
          style={[StyleSheet.absoluteFill, { backgroundColor: scenery.wallpaper, opacity: shown }]}
        />
        <View
          accessible
          accessibilityLabel={'Örnek widget: ' + content.label}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          style={[s.widget, { backgroundColor: c.bg }]}
        >
          <View
            ref={carRef}
            collapsable={false}
            style={[s.gauge, car, { opacity: arriving ? 0 : 1 }]}
          >
            <Image source={source} onError={photo ? onPhotoError : undefined} style={car} />
          </View>
          <Text allowFontScaling={false} numberOfLines={1} style={[s.name, { color: c.text }]}>
            {content.name}
          </Text>
          <View style={s.numbers}>
            <View ref={rangeRef} collapsable={false} style={{ opacity: arriving ? 0 : 1 }}>
              <WidgetRange content={content} />
            </View>
            <View style={[s.baseline, { gap: 12 }]}>
              <Text allowFontScaling={false} style={[s.percent, { color: c.accent }]}>
                {content.percent}
              </Text>
              <Text allowFontScaling={false} style={[s.updated, { color: c.muted }]}>
                {content.updated}
              </Text>
            </View>
          </View>
        </View>
        <View accessibilityElementsHidden style={s.apps}>
          {[0, 4].map((row) => (
            <View key={row} style={s.row}>
              {[0, 1, 2, 3].map((i) =>
                row + i === 0 ? (
                  <View key={i} style={[s.app, s.ours]}>
                    <Star width={30} />
                  </View>
                ) : (
                  <View key={i} style={[s.app, s.other, { backgroundColor: c.panel }]} />
                ),
              )}
            </View>
          ))}
        </View>
      </View>
      <Text style={[s.how, { color: c.text }]}>
        Eklemek için ana ekranında boş bir yere basılı tut, <Text style={s.bold}>Düzenle</Text>
        {"'ye ve "}
        <Text style={s.bold}>Araç Takımı Ekle</Text>
        {"'ye dokun."}
      </Text>
    </View>
  );
}

/** Where one thing flies from and to, both measured against the tutorial's own corner. */
export type Leg = { from: Place; to: Place };

/** The car and its range on their way from the road into the widget. */
export function TutorialFlight({
  car,
  range,
  content,
  bodyType,
  photo,
  turns,
  onDone,
}: {
  car: Leg;
  range: Leg;
  content: WidgetContent;
  bodyType: BodyType;
  photo?: { uri: string };
  /** The car looked right on the road, and turns back on the way. */
  turns: boolean;
  onDone: () => void;
}) {
  const { source } = useWidgetPicture(bodyType, content.low, photo);
  const [flown] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const flight = Animated.timing(flown, {
      toValue: 1,
      duration: 1000,
      easing: Easing.bezier(0.45, 0, 0.15, 1),
      useNativeDriver: true,
    });
    // Also when it is cut short: the widget must not stay without them.
    flight.start(onDone);
    return () => flight.stop();
    // Started once. `onDone` only sets state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flown]);

  const between = (from: number, to: number) =>
    flown.interpolate({ inputRange: [0, 1], outputRange: [from, to] });
  const moving = ({ from, to }: Leg) => {
    const start = flightFrom(from, to)!;
    return {
      position: 'absolute' as const,
      left: to.x,
      top: to.y,
      width: to.width,
      height: to.height,
      transform: [
        { translateX: between(start.translateX, 0) },
        { translateY: between(start.translateY, 0) },
        { scale: between(start.scale, 1) },
      ],
    };
  };
  const size = { width: car.to.width, height: car.to.height };

  return (
    <View pointerEvents="none" accessibilityElementsHidden style={StyleSheet.absoluteFill}>
      <Animated.View style={moving(car)}>
        <Animated.View
          style={{
            transform: [
              { perspective: 700 },
              {
                rotateY: flown.interpolate({
                  inputRange: [0, 1],
                  outputRange: [turns ? '180deg' : '0deg', '0deg'],
                }),
              },
            ],
          }}
        >
          <Image source={source} style={size} />
          {/* The drawing takes on the widget's colours on the way. */}
          {!photo && (
            <Animated.Image
              source={DRAWINGS[bodyType].source}
              style={[s.over, size, { opacity: between(1, 0) }]}
            />
          )}
        </Animated.View>
      </Animated.View>
      <Animated.View style={moving(range)}>
        <WidgetRange content={content} />
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  play: { flexGrow: 1, justifyContent: 'center', gap: 12, paddingVertical: 12 },
  stage: { borderRadius: 38, overflow: 'hidden', padding: 18 },
  widget: { minHeight: 158, borderRadius: 26, padding: 16, justifyContent: 'space-between' },
  gauge: { position: 'absolute', top: 40, right: 14 },
  over: { position: 'absolute', left: 0, top: 0 },
  name: { fontSize: 15, fontWeight: '600' },
  numbers: { alignItems: 'flex-start', marginTop: 8 },
  baseline: { flexDirection: 'row', alignItems: 'baseline', gap: 3 },
  range: {
    fontSize: 38,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    transform: [{ scaleX: 1.2 }],
  },
  km: { fontSize: 15, fontWeight: '500' },
  percent: { fontSize: 15, fontWeight: '700' },
  updated: { fontSize: 12 },
  apps: { gap: 16, marginTop: 18 },
  row: { flexDirection: 'row', justifyContent: 'space-around' },
  app: {
    width: 54,
    height: 54,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ours: { backgroundColor: '#000' },
  other: { opacity: 0.6 },
  how: { fontSize: 15, lineHeight: 21, textAlign: 'center' },
  bold: { fontWeight: '700' },
});
