import { type ComponentRef, useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Easing,
  Image,
  Pressable,
  StyleSheet,
  Text,
  useColorScheme,
  View,
  type LayoutRectangle,
} from 'react-native';
import { widgetOpened } from '../haptics';
import { useColors } from './colors';
import { Star } from './Star';
import { HEIGHT } from './tank';
import { TankBar } from './TankBar';
import type { ExampleProps, TutorialPage } from './Tutorial';
import { useReducedMotion } from './useReducedMotion';
import { EXAMPLE } from './tutorialExample';
import { EXAMPLE_LITRES, exampleWidget, growFrom } from './widgetExample';

const sedan = require('./cars/sedan.png');
// The real widget's own pictures of the example car.
const pictures = {
  light: {
    empty: require('../widget/cars/sedan-empty-light.png'),
    full: require('../widget/cars/sedan-full-light.png'),
  },
  dark: {
    empty: require('../widget/cars/sedan-empty-dark.png'),
    full: require('../widget/cars/sedan-full-dark.png'),
  },
};
const CAR_ASPECT = 148 / 480;

/** The widget of widget/FuelWidget.tsx, rebuilt here. Like the real one, its text has one size. */
function ExampleWidget({ content }: { content: ReturnType<typeof exampleWidget> }) {
  const c = useColors();
  const car = useColorScheme() === 'dark' ? pictures.dark : pictures.light;
  const [width, setWidth] = useState(0);
  // Narrower on a small iPhone, so that the range doesn't reach under the car.
  const size = { width: Math.min(158, Math.round(width * 0.48)), height: 0 };
  size.height = size.width * CAR_ASPECT;
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={[s.widget, { backgroundColor: c.bg }]}
    >
      <View style={[s.gauge, size]}>
        <Image source={car.empty} style={size} />
        <View style={[s.level, { height: size.height * content.level }]}>
          <Image source={car.full} style={[s.bottom, size]} />
        </View>
      </View>
      <Text allowFontScaling={false} style={[s.name, { color: c.text }]}>
        {content.name}
      </Text>
      <View style={s.numbers}>
        <View style={s.baseline}>
          <Text
            allowFontScaling={false}
            style={[
              s.range,
              {
                color: c.text,
                marginHorizontal: content.range.length * 38 * 0.06,
              },
            ]}
          >
            {content.range}
          </Text>
          <Text allowFontScaling={false} style={[s.km, { color: c.text }]}>
            km
          </Text>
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
  );
}

function Widget({ onTried }: ExampleProps) {
  const c = useColors();
  const dark = useColorScheme() === 'dark';
  const reduced = useReducedMotion();
  // Taken once, so that the widget's time stands still.
  const [content] = useState(() => exampleWidget(Date.now()));
  const [open, setOpen] = useState(false);
  const [screen, setScreen] = useState<LayoutRectangle>();
  const [widget, setWidget] = useState<LayoutRectangle>();
  const [grown] = useState(() => new Animated.Value(0));
  const main = useRef<ComponentRef<typeof View>>(null);

  const tap = () => {
    widgetOpened();
    setOpen(true);
    onTried();
    if (reduced === false) {
      Animated.timing(grown, {
        toValue: 1,
        duration: 420,
        easing: Easing.bezier(0.2, 0.8, 0.2, 1),
        useNativeDriver: true,
      }).start();
    } else grown.setValue(1);
  };

  // The widget is gone for VoiceOver now, so its focus goes to what took its place.
  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      if (main.current) AccessibilityInfo.sendAccessibilityEvent(main.current, 'focus');
    }, 100);
    return () => clearTimeout(timer);
  }, [open]);

  const from = screen && widget ? growFrom(widget, screen) : undefined;
  const to = (start: number, end: number) =>
    grown.interpolate({ inputRange: [0, 1], outputRange: [start, end] });
  const fade = (inputRange: number[], outputRange: number[]) =>
    grown.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });

  return (
    <View style={s.play}>
      {/* The two screens lie on each other in a row, so that the taller one gives the height. */}
      <View
        onLayout={(e) => setScreen(e.nativeEvent.layout)}
        style={[s.stage, { backgroundColor: dark ? '#080b10' : '#cfd8e2' }]}
      >
        <View style={[s.layer, s.home]} accessibilityElementsHidden={open}>
          <Animated.View
            // Measured here, as the card grows from this place on the stage.
            onLayout={(e) => setWidget(e.nativeEvent.layout)}
            style={{ opacity: fade([0, 0.4], [1, 0]) }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={'Örnek widget: ' + content.label}
              accessibilityHint="Uygulamayı açar"
              disabled={open}
              onPress={tap}
              style={({ pressed }) => ({ opacity: pressed ? 0.65 : 1 })}
            >
              <ExampleWidget content={content} />
            </Pressable>
          </Animated.View>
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
        <View
          ref={main}
          accessible={open}
          accessibilityLabel={'Örnek ana ekran: ' + content.screenLabel}
          accessibilityElementsHidden={!open}
          // Until then, taps go through to the widget underneath.
          pointerEvents={open ? 'auto' : 'none'}
          style={[s.layer, s.over]}
        >
          {/* Only this empty card is stretched: what stands on it keeps its shape. */}
          {from && (
            <Animated.View
              style={[
                StyleSheet.absoluteFill,
                s.card,
                {
                  backgroundColor: c.bg,
                  opacity: fade([0, 0.15], [0, 1]),
                  transform: [
                    { translateX: to(from.translateX, 0) },
                    { translateY: to(from.translateY, 0) },
                    { scaleX: to(from.scaleX, 1) },
                    { scaleY: to(from.scaleY, 1) },
                  ],
                },
              ]}
            />
          )}
          <Animated.View
            style={[
              s.main,
              {
                opacity: fade([0.2, 1], [0, 1]),
                transform: [{ scale: to(from?.scaleX ?? 1, 1) }],
              },
            ]}
          >
            <View style={s.head}>
              <Text maxFontSizeMultiplier={1.5} style={[s.mainName, { color: c.text }]}>
                {content.name}
              </Text>
              <Text
                maxFontSizeMultiplier={1.5}
                style={[s.mark, { color: c.muted, borderColor: c.line }]}
              >
                Örnek
              </Text>
            </View>
            <Image source={sedan} resizeMode="contain" style={s.car} />
            {/* The bar comes in with the screen, so that its liquid is seen rising. It can't be
                touched: here it is part of a picture of the app. */}
            <View pointerEvents="none" style={{ height: HEIGHT }}>
              {open && (
                <TankBar
                  litres={EXAMPLE_LITRES}
                  capacity={EXAMPLE.tankLitres}
                  low={content.low}
                  reduced={reduced}
                />
              )}
            </View>
            <View style={s.go}>
              <Text maxFontSizeMultiplier={1.5} style={[s.text, { color: c.text }]}>
                Tahmini menzil
              </Text>
              <View style={s.baseline}>
                <Text maxFontSizeMultiplier={1.5} style={[s.goRange, { color: c.text }]}>
                  {content.range}
                </Text>
                <Text maxFontSizeMultiplier={1.5} style={[s.km, { color: c.text }]}>
                  km
                </Text>
              </View>
            </View>
          </Animated.View>
        </View>
      </View>
      <Text style={[s.text, s.hint, { color: c.muted }]}>
        {open ? 'Uygulama açıldı' : "Widget'a dokun"}
      </Text>
    </View>
  );
}

export const widgetPage: TutorialPage = {
  title: 'Çıkmadan önce bak.',
  text: "Tahmini menzilin uygulamada ve ana ekranındaki widget'ta.",
  Example: Widget,
};

const s = StyleSheet.create({
  play: { flexGrow: 1, justifyContent: 'center', gap: 12, paddingVertical: 14 },
  stage: { flexDirection: 'row', borderRadius: 38, overflow: 'hidden' },
  layer: { width: '100%' },
  home: { padding: 20 },
  over: { marginLeft: '-100%' },
  widget: {
    minHeight: 158,
    borderRadius: 26,
    padding: 16,
    justifyContent: 'space-between',
  },
  gauge: { position: 'absolute', top: 44, right: 16 },
  level: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    overflow: 'hidden',
  },
  bottom: { position: 'absolute', bottom: 0 },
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
  card: { borderRadius: 38 },
  apps: { gap: 18, marginTop: 20 },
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
  main: { padding: 20, gap: 10 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  mainName: {
    fontSize: 20,
    fontWeight: '600',
    letterSpacing: -0.2,
    flexShrink: 1,
  },
  mark: {
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 11,
    paddingVertical: 3,
    fontSize: 13,
  },
  car: {
    width: '88%',
    height: undefined,
    aspectRatio: 1036 / 320,
    alignSelf: 'center',
  },
  go: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minHeight: 40,
  },
  goRange: {
    fontSize: 25,
    fontWeight: '600',
    letterSpacing: -0.75,
    fontVariant: ['tabular-nums'],
    transform: [{ scaleX: 1.2 }],
    marginHorizontal: 10,
  },
  text: { fontSize: 15, lineHeight: 21 },
  hint: { textAlign: 'center', minHeight: 21 },
});
