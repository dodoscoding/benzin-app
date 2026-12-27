import { type ComponentRef, type Ref, useEffect, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { BodyType } from '../db/rules';
import { falling } from '../widget/falling';
import type { WidgetContent } from '../widget/widgetContent';
import { useColors } from './colors';
import { savedScene } from './savedScene';
import { isMirrored, sideStance, type Stance } from './stance';
import { Star } from './Star';
import { DRAWINGS } from './TutorialRoad';
import { flightFrom, type Place } from './widgetExample';
import { t } from '../i18n';

// The real widget's own roads, by how the car on them is seen.
const roads = {
  sunny: {
    front: require('../widget/scenes/widget-sunny-front-medium.jpg'),
    mirrored: require('../widget/scenes/widget-sunny-mirrored-medium.jpg'),
    side: require('../widget/scenes/widget-sunny-side-medium.jpg'),
  },
  sunrise: {
    front: require('../widget/scenes/widget-sunrise-front-medium.jpg'),
    mirrored: require('../widget/scenes/widget-sunrise-mirrored-medium.jpg'),
    side: require('../widget/scenes/widget-sunrise-side-medium.jpg'),
  },
  cloudy: {
    front: require('../widget/scenes/widget-cloudy-front-medium.jpg'),
    mirrored: require('../widget/scenes/widget-cloudy-mirrored-medium.jpg'),
    side: require('../widget/scenes/widget-cloudy-side-medium.jpg'),
  },
  fog: {
    front: require('../widget/scenes/widget-fog-front-medium.jpg'),
    mirrored: require('../widget/scenes/widget-fog-mirrored-medium.jpg'),
    side: require('../widget/scenes/widget-fog-side-medium.jpg'),
  },
  sunset: {
    front: require('../widget/scenes/widget-sunset-front-medium.jpg'),
    mirrored: require('../widget/scenes/widget-sunset-mirrored-medium.jpg'),
    side: require('../widget/scenes/widget-sunset-side-medium.jpg'),
  },
  rain: {
    front: require('../widget/scenes/widget-rain-front-medium.jpg'),
    mirrored: require('../widget/scenes/widget-rain-mirrored-medium.jpg'),
    side: require('../widget/scenes/widget-rain-side-medium.jpg'),
  },
  snow: {
    front: require('../widget/scenes/widget-snow-front-medium.jpg'),
    mirrored: require('../widget/scenes/widget-snow-mirrored-medium.jpg'),
    side: require('../widget/scenes/widget-snow-side-medium.jpg'),
  },
  night: {
    front: require('../widget/scenes/widget-night-front-medium.jpg'),
    mirrored: require('../widget/scenes/widget-night-mirrored-medium.jpg'),
    side: require('../widget/scenes/widget-night-side-medium.jpg'),
  },
};

type Photo = { uri: string; stance: Stance };

/** The real widget's height, in which its measures below are given, and its width. */
const HEIGHT = 170;
const WIDTH = 364;
const carUnits = (photo?: Photo) => (photo ? 214 : 196);

function WidgetRange({ content, unit }: { content: WidgetContent; unit: number }) {
  const c = useColors();
  const onRoad = savedScene() !== 'plain';
  // As in the widget: a word above the number says that it is an estimate.
  const digits = content.range.replace('~', '');
  // From 1.000 km the range has a dot and five characters.
  const size = { fontSize: (digits.length > 4 ? 28 : 36) * unit };
  const color = content.low ? c.amber : onRoad ? '#fff' : c.text;
  return (
    <View style={[s.baseline, { gap: 6 * unit }]}>
      <Text allowFontScaling={false} style={[s.range, size, { color }]}>
        {digits}
      </Text>
      <Text allowFontScaling={false} style={[s.range, size, { color }]}>
        km
      </Text>
    </View>
  );
}

type ViewRef = Ref<ComponentRef<typeof View>>;

/**
 * A home screen with the medium widget of widget-extension/FuelWidgets.swift, rebuilt here. Like the real one, its text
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
  photo?: Photo;
  /** The car and the range are still on their way, so their places are empty. */
  arriving: boolean;
  carRef: ViewRef;
  rangeRef: ViewRef;
  /** The places for the car and the range can be measured. */
  onLaidOut: () => void;
  onPhotoError: () => void;
}) {
  const c = useColors();
  const [scene] = useState(savedScene);
  const [width, setWidth] = useState(0);
  const unit = width / WIDTH;
  const { source, aspect } = photo
    ? { source: { uri: photo.uri }, aspect: 2 / 3 }
    : DRAWINGS[bodyType];
  // The photo has a margin around the car, the drawing has none.
  const carWidth = carUnits(photo) * unit;
  const car = { width: carWidth, height: carWidth * aspect };
  const wheels = (photo?.stance ?? sideStance).near.y * car.height;
  const view = !photo ? 'side' : isMirrored(photo.stance) ? 'mirrored' : 'front';
  const text = scene === 'plain' ? c.text : '#fff';
  const small = { fontSize: 12 * unit, color: scene === 'plain' ? c.muted : '#ffffffd9' };
  useEffect(() => {
    if (width) onLaidOut();
    // Once, when the width is known.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [width]);

  return (
    <View style={s.play}>
      <View style={s.stage}>
        <View
          accessible
          accessibilityLabel={t('Örnek widget: {label}', { label: content.label })}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
          style={[s.widget, { backgroundColor: c.bg }]}
        >
          {scene !== 'plain' && <Image source={roads[scene][view]} style={s.road} />}
          <View
            ref={carRef}
            collapsable={false}
            style={[
              s.car,
              car,
              {
                right: (photo ? 1 : 10) * unit,
                top: 152 * unit - wheels,
                opacity: arriving ? 0 : 1,
              },
            ]}
          >
            <Image source={source} onError={photo ? onPhotoError : undefined} style={car} />
          </View>
          {scene !== 'plain' && (
            <Svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} style={s.road}>
              {falling(scene, WIDTH, HEIGHT).map(({ d, stroke, opacity }) => (
                <Path
                  key={d}
                  d={d}
                  opacity={opacity}
                  strokeLinecap="round"
                  {...(stroke ? { stroke: '#dcebfa', strokeWidth: stroke } : { fill: '#fff' })}
                />
              ))}
            </Svg>
          )}
          <View style={[s.texts, { paddingHorizontal: 16 * unit, paddingVertical: 14 * unit }]}>
            <Text
              allowFontScaling={false}
              numberOfLines={1}
              style={[s.name, { color: text, fontSize: 15 * unit }]}
            >
              {content.name}
            </Text>
            <Text allowFontScaling={false} style={small}>
              {content.updated}
            </Text>
            <View style={s.space} />
            <Text allowFontScaling={false} style={[small, { fontSize: 13 * unit }]}>
              {t('Yaklaşık')}
            </Text>
            <View
              ref={rangeRef}
              collapsable={false}
              style={[s.fitted, { opacity: arriving ? 0 : 1 }]}
            >
              <WidgetRange content={content} unit={unit} />
            </View>
            <View style={[s.tank, { gap: 8 * unit }]}>
              <View style={[s.track, { width: 92 * unit, height: 7 * unit }]}>
                <View style={[s.fuel, { width: `${content.level * 100}%` }]} />
              </View>
              <Text
                allowFontScaling={false}
                style={[s.percent, { color: text, fontSize: 14 * unit }]}
              >
                {content.percent}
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
        {t('Eklemek için ana ekranında boş bir yere basılı tut,')}{' '}
        <Text style={s.bold}>{t('Düzenle')}</Text>
        {t("'ye ve ")}
        <Text style={s.bold}>{t('Araç Takımı Ekle')}</Text>
        {t("'ye dokun.")}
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
  onDone,
}: {
  car: Leg;
  range: Leg;
  content: WidgetContent;
  bodyType: BodyType;
  photo?: Photo;
  onDone: () => void;
}) {
  const source = photo ? { uri: photo.uri } : DRAWINGS[bodyType].source;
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
  const unit = car.to.width / carUnits(photo);
  const size = { width: car.to.width, height: car.to.height };

  return (
    <View pointerEvents="none" accessibilityElementsHidden style={StyleSheet.absoluteFill}>
      <Animated.View style={moving(car)}>
        <Image source={source} style={size} />
      </Animated.View>
      <Animated.View style={moving(range)}>
        <WidgetRange content={content} unit={unit} />
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  play: { flexGrow: 1, justifyContent: 'center', gap: 12, paddingVertical: 12 },
  stage: { paddingVertical: 8 },
  widget: { aspectRatio: WIDTH / HEIGHT, borderRadius: 26, overflow: 'hidden' },
  road: { position: 'absolute', width: '100%', height: '100%' },
  car: { position: 'absolute' },
  texts: { flex: 1, alignItems: 'flex-start' },
  space: { flex: 1 },
  fitted: { alignSelf: 'flex-start' },
  name: { fontWeight: '600' },
  baseline: { flexDirection: 'row', alignItems: 'baseline' },
  range: { fontWeight: '600', fontVariant: ['tabular-nums'] },
  tank: { flexDirection: 'row', alignItems: 'center' },
  track: { borderRadius: 4, overflow: 'hidden', backgroundColor: '#ffffff47' },
  fuel: { height: '100%', borderRadius: 4, backgroundColor: '#5cb8fa' },
  percent: { fontWeight: '700' },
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
