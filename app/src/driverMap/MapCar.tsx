import { Image, StyleSheet, View } from 'react-native';
import Svg, {
  Defs,
  Ellipse,
  G,
  LinearGradient,
  Path,
  RadialGradient,
  Stop,
} from 'react-native-svg';
import type { BodyType } from '../db/rules';
import { CarPhoto } from '../screens/CarPhoto';
import { Icon } from '../screens/MainScreen';
import type { CarMark } from './carMark';

/** The driver's car, and how they want to see it on the map. */
export type CarLook = { color: string; bodyType: BodyType; carId?: number; mark: CarMark };

/**
 * Made by scripts/mapCars/draw.mjs, leaning as the map does. The shape takes the car's colour, and the
 * light goes over it.
 */
const models = {
  sedan: { shape: require('./cars/sedan-shape.png'), light: require('./cars/sedan-light.png') },
  hatchback: {
    shape: require('./cars/hatchback-shape.png'),
    light: require('./cars/hatchback-light.png'),
  },
  suv: { shape: require('./cars/suv-shape.png'), light: require('./cars/suv-light.png') },
};
const ground = require('./cars/ground.png');
/** In points, in the driving view. The place of the car is in the middle of each. */
const MODEL = { width: 108, height: 152 };
const GROUND = { width: 140, height: 280 };
/** On the map that nobody drives on, compared with the driving view. */
export const PARKED = 0.86;

/** The car as the driver chose it, its front up. The middle is its place on the map. */
export function MapCar({ look, size, night }: { look: CarLook; size: number; night: boolean }) {
  if (look.mark === 'arrow') return <Arrow size={size} night={night} />;
  if (look.mark === 'photo') return <Framed look={look} size={size} night={night} />;
  const { shape, light } = models[look.bodyType];
  const model = { width: MODEL.width * size, height: MODEL.height * size };
  const under = { width: GROUND.width * size, height: GROUND.height * size };
  // Apple's map takes a tap for whatever mark is there, so the mark is only as large as the car.
  const out = { left: (model.width - under.width) / 2, top: (model.height - under.height) / 2 };
  return (
    <View style={model}>
      <Image accessible={false} fadeDuration={0} source={ground} style={[s.over, under, out]} />
      <Image
        accessible={false}
        fadeDuration={0}
        source={shape}
        style={[s.over, model, { tintColor: look.color }]}
      />
      <Image accessible={false} fadeDuration={0} source={light} style={[s.over, model]} />
    </View>
  );
}

const ARROW = 132;

function Arrow({ size, night }: { size: number; night: boolean }) {
  const edge = night ? '#8fdcff' : '#0a6fe8';
  return (
    <Svg width={ARROW * size} height={ARROW * size} viewBox="-66 -66 132 132">
      <Defs>
        <RadialGradient id="arrowGlow" cx="50%" cy="50%" r="50%">
          <Stop offset="0.45" stopColor="#1b8cff" stopOpacity={0.6} />
          <Stop offset="1" stopColor="#1b8cff" stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="arrowLeft" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#8fdcff" />
          <Stop offset="1" stopColor="#1b8cff" />
        </LinearGradient>
        <LinearGradient id="arrowRight" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#36a9ff" />
          <Stop offset="1" stopColor="#0053d6" />
        </LinearGradient>
      </Defs>
      <Ellipse cy={13} rx={66} ry={45} fill="url(#arrowGlow)" />
      <Ellipse
        cy={13}
        rx={50}
        ry={31}
        fill={edge}
        fillOpacity={0.16}
        stroke={edge}
        strokeOpacity={0.8}
        strokeWidth={2}
      />
      <G scale={1.1}>
        <Path d="M0 -30 L33 36 L0 23 L-33 36Z" fill="#00286b" />
        <Path d="M0 -36 L-33 30 L0 17Z" fill="url(#arrowLeft)" />
        <Path d="M0 -36 L33 30 L0 17Z" fill="url(#arrowRight)" />
        <Path
          d="M0 -36 L33 30 L0 17 L-33 30Z"
          fill="none"
          stroke="#ffffff"
          strokeWidth={3.5}
          strokeLinejoin="round"
        />
      </G>
    </Svg>
  );
}

const FRAME = 88;
const TIP = 24;

/** The car's own photo in a round frame, with a tip that shows where its front is. */
function Framed({ look, size, night }: { look: CarLook; size: number; night: boolean }) {
  const color = night ? '#4cc3ff' : '#0a6fe8';
  const wide = FRAME * size;
  return (
    <View style={[s.middle, { width: wide, height: wide + 2 * TIP * size }]}>
      <Svg width={42 * size} height={TIP * size} viewBox="0 0 42 24" style={s.tip}>
        <Path
          d="M4 26 L21 4 L38 26Z"
          fill={color}
          stroke={color}
          strokeWidth={3}
          strokeLinejoin="round"
        />
      </Svg>
      <View
        style={[
          s.middle,
          { width: wide, height: wide, borderRadius: wide / 2, borderWidth: 4 * size },
          {
            backgroundColor: night ? '#152a40' : '#f4f8fd',
            borderColor: color,
            shadowColor: color,
          },
          s.glow,
        ]}
      >
        {look.carId === undefined ? (
          <Icon name="car" color={color} size={40 * size} />
        ) : (
          <CarPhoto carId={look.carId} style={{ width: 74 * size, height: 50 * size }} />
        )}
      </View>
    </View>
  );
}

/** The driver's own car on the tilted map, which turns under it. */
export function DrivenCar({
  x,
  y,
  ...car
}: {
  x: number;
  y: number;
  look: CarLook;
  night: boolean;
}) {
  return (
    <View pointerEvents="none" accessible={false} style={[s.place, { left: x, top: y }]}>
      <MapCar {...car} size={1} />
    </View>
  );
}

const s = StyleSheet.create({
  middle: { alignItems: 'center', justifyContent: 'center' },
  over: { position: 'absolute', left: 0, top: 0 },
  tip: { position: 'absolute', top: 0 },
  glow: { shadowOpacity: 0.7, shadowRadius: 12, shadowOffset: { width: 0, height: 0 } },
  // Without a size, so that what is in it stands around the place.
  place: {
    position: 'absolute',
    width: 0,
    height: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
