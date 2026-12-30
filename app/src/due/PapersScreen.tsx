import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { cars } from '../db/fleet';
import { GarageImage, savedFinish } from '../garage/GarageScreen';
import { Drawn } from '../screens/CarCard';
import { skyUnder } from '../screens/carSky';
import { useColors } from '../screens/colors';
import { onSceneChanged, savedScene } from '../screens/savedScene';
import { SceneBackground } from '../screens/SceneBackground';
import type { Scene } from '../screens/scenes';
import { STANDING_HEIGHT, WHEELS_UP } from '../screens/StandingCar';
import { carsFirst } from './due';
import { DueDates } from './DueDates';
import { t } from '../i18n';

const SIDE = 20;
/** The room under the name, in which the whole car stands. */
const ROOM = 125;
/** How far the car's wheels stand above the band's lower edge. */
const WHEELS = 24;
/** How wide the road of a standing car is once scaled down. The drawn cars are lower. */
const PHOTO = 217;
const DRAWN = 250;

/**
 * The seyrüsefer and insurance dates of every car, the one of a tapped reminder first, else the one
 * on the main screen.
 */
export function PapersScreen({
  carId,
  tapped,
  back,
}: {
  carId: number;
  tapped?: number;
  back: () => void;
}) {
  const c = useColors();
  const width = useWindowDimensions().width - 2 * SIDE;
  const [scene, setScene] = useState(savedScene);
  useEffect(() => onSceneChanged(() => setScene(savedScene())), []);
  const all = carsFirst(cars(), tapped, carId);
  return (
    <ScrollView onAccessibilityEscape={back} contentContainerStyle={s.page}>
      <Pressable
        accessibilityRole="button"
        onPress={back}
        style={({ pressed }) => [s.back, { opacity: pressed ? 0.55 : 1 }]}
      >
        <Text style={[s.backText, { color: c.accent }]}>
          ‹{'  '}
          {t('Ana ekran')}
        </Text>
      </Pressable>
      <Text accessibilityRole="header" style={[s.title, { color: c.text }]}>
        {t('Seyrüsefer ve sigorta')}
      </Text>
      {all.map(({ id, name }) => (
        <View key={id} style={[s.card, { backgroundColor: c.panel }]}>
          <CarBand id={id} name={name} scene={scene} width={width} />
          <DueDates carId={id} inset={18} />
        </View>
      ))}
    </ScrollView>
  );
}

/** The car's name over the driver's scene, with the car standing on it. */
function CarBand({
  id,
  name,
  scene,
  width,
}: {
  id: number;
  name: string;
  scene: Scene;
  width: number;
}) {
  const [now] = useState(Date.now);
  const [mirrored, setMirrored] = useState(false);
  const [failed, setFailed] = useState(false);
  const finish = savedFinish(id);
  const photo = !!finish && !failed;
  const road = scene === 'plain' ? undefined : scene;
  const scale = (photo ? PHOTO : DRAWN) / width;
  // Its own name, as a browser would share it between all pictures.
  const shade = 'papersShade' + id;
  return (
    <View style={[s.band, !road && { backgroundColor: skyUnder(scene, now)[0] }]}>
      {road && (
        <SceneBackground
          scene={road}
          width={width}
          wheels={WHEELS}
          side={!photo}
          mirrored={photo && mirrored}
        />
      )}
      {/* As large as on the main screen, and then made smaller with its shadow and its light. */}
      <View
        pointerEvents="none"
        style={[s.car, { width, bottom: WHEELS - WHEELS_UP * scale, transform: [{ scale }] }]}
      >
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
      {/* So that the name reads on any sky. */}
      <View pointerEvents="none" style={s.shade}>
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient id={shade} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#000000" stopOpacity={0.6} />
              <Stop offset="1" stopColor="#000000" stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill={`url(#${shade})`} />
        </Svg>
      </View>
      <Text accessibilityRole="header" numberOfLines={2} style={s.name}>
        {name}
      </Text>
      <View style={s.room} />
    </View>
  );
}

const s = StyleSheet.create({
  page: { paddingHorizontal: SIDE, gap: 14, paddingBottom: 36 },
  back: { minHeight: 44, justifyContent: 'center', marginBottom: -8 },
  backText: { fontSize: 15, fontWeight: '600' },
  title: { fontSize: 30, fontWeight: '700', letterSpacing: -0.7 },
  card: { borderRadius: 26, overflow: 'hidden' },
  band: { minHeight: 168, overflow: 'hidden' },
  car: {
    position: 'absolute',
    left: 0,
    height: STANDING_HEIGHT,
    transformOrigin: 'center bottom',
  },
  shade: { position: 'absolute', left: 0, right: 0, top: 0, height: '60%' },
  name: { color: '#ffffff', fontSize: 21, fontWeight: '700', paddingHorizontal: 18, paddingTop: 13 },
  room: { height: ROOM },
});
