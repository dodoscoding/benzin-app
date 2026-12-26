import {
  type ComponentRef,
  memo,
  type Ref,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Animated, Image, StyleSheet, View, type ImageSourcePropType } from 'react-native';
import Svg, {
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
  Text,
} from 'react-native-svg';
import type { BodyType } from '../db/rules';
import type { MovingParts } from '../garage/movingParts';
import { dark } from './colors';
import {
  blend,
  bobAt,
  type Colour,
  HORIZON,
  lampPulse,
  lampsAt,
  nightAt,
  PICTURE,
  project,
  pumpDisplay,
  roadPaths,
  rolled,
  STATION_LAYERS,
  type StationLayer,
  stationLayer,
  stationLight,
  toneAt,
  TRIP,
  type View as Camera,
  views,
  wheelTransform,
} from './roadTrip';
import { StandingCar, standingBox, STANDING_HEIGHT } from './StandingCar';
import { isMirrored, sideStance, type Stance } from './stance';
import { TurningWheel } from './TurningWheel';
import type { Place } from './widgetExample';

/**
 * The drawings of the cars, and where their wheels and headlight are, as shares of the width:
 * across, down and the wheel's radius.
 */
export const DRAWINGS = {
  sedan: {
    source: require('./cars/sedan.png'),
    aspect: 320 / 1036,
    wheels: [
      [0.184, 0.236, 0.071],
      [0.795, 0.236, 0.071],
    ],
    lamp: [0.066, 0.156],
  },
  hatchback: {
    source: require('./cars/hatchback.png'),
    aspect: 420 / 1026,
    wheels: [
      [0.204, 0.32, 0.086],
      [0.85, 0.32, 0.086],
    ],
    lamp: [0.08, 0.205],
  },
  suv: {
    source: require('./cars/suv.png'),
    aspect: 438 / 1040,
    wheels: [
      [0.194, 0.326, 0.089],
      [0.807, 0.326, 0.089],
    ],
    lamp: [0.063, 0.184],
  },
};

/** The roads of the main screen without what moves, and the station in layers. */
const scenes = {
  photo: {
    sunset: require('./scenes/sunset-bare.jpg'),
    night: require('./scenes/night-bare.jpg'),
    shop: require('./scenes/station-shop.webp'),
    canopy: require('./scenes/station-canopy.webp'),
    pumps: require('./scenes/station-pumps.webp'),
  },
  side: {
    sunset: require('./scenes/sunset-bare-side.jpg'),
    night: require('./scenes/night-bare-side.jpg'),
    shop: require('./scenes/station-shop-side.webp'),
    canopy: require('./scenes/station-canopy-side.webp'),
    pumps: require('./scenes/station-pumps-side.webp'),
  },
};
/** The colours at the top of the two pictures, which go on above them. */
const SKY: [Colour, Colour] = [
  [32, 28, 66],
  [4, 6, 15],
];
/** The sky above the pictures, by the share of the way driven. */
export const skyAt = (progress: number) => blend(...SKY, nightAt(progress));
/** A road picture is this wide in points, and this much of it lies below the wheels. */
const WIDTH = 402;
export const ROAD_BELOW_WHEELS = 70;
/** The band of the picture, in its pixels, in which something moves on the road. */
const BAND = { top: 900, height: 600 };

/** A soft round light: `alpha` in the middle, gone at the rim. */
function Falloff({ id, color, alpha }: { id: string; color: string; alpha: number }) {
  return (
    <RadialGradient id={id} cx="50%" cy="50%" r="50%">
      <Stop offset="0" stopColor={color} stopOpacity={alpha} />
      <Stop offset="0.2" stopColor={color} stopOpacity={alpha * 0.4} />
      <Stop offset="0.5" stopColor={color} stopOpacity={alpha * 0.1} />
      <Stop offset="1" stopColor={color} stopOpacity={0} />
    </RadialGradient>
  );
}

/** A still picture, which a new frame leaves alone. */
const Still = memo(function Still({
  source,
  width,
  height,
  left = 0,
}: {
  source: ImageSourcePropType;
  width: number;
  height: number;
  left?: number;
}) {
  return (
    <Image
      accessible={false}
      source={source}
      // Appearing on the way, it must not fade in by itself.
      fadeDuration={0}
      style={{ position: 'absolute', left, top: 0, width, height }}
    />
  );
});

/** A light on the ground, in the picture's pixels. */
const Pool = memo(function Pool({
  x,
  y,
  rx,
  ry,
  color,
  alpha,
  width,
  height,
}: {
  x: number;
  y: number;
  rx: number;
  ry: number;
  color: string;
  alpha: number;
  width: number;
  height: number;
}) {
  return (
    <Svg
      width={width}
      height={height}
      viewBox={`0 0 ${PICTURE.width} ${PICTURE.height}`}
      style={s.over}
    >
      <Defs>
        <Falloff id="pool" color={color} alpha={alpha} />
      </Defs>
      <Ellipse cx={x} cy={y} rx={rx} ry={ry} fill="url(#pool)" />
    </Svg>
  );
});

/** A fade into one colour, from the top down. */
export const Fade = memo(function Fade({
  color,
  from,
  to,
  height,
}: {
  color: string;
  from: number;
  to: number;
  height: number;
}) {
  return (
    <Svg width="100%" height={height}>
      <Defs>
        <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity={from} />
          <Stop offset="1" stopColor={color} stopOpacity={to} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height={height} fill="url(#fade)" />
    </Svg>
  );
});

/** Keeps the title readable when the station's canopy comes in behind it. */
export const TitleShade = memo(function TitleShade({ height }: { height: number }) {
  return (
    <Svg width="100%" height={height}>
      <Defs>
        <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#04060f" stopOpacity={0.9} />
          <Stop offset="0.75" stopColor="#04060f" stopOpacity={0.8} />
          <Stop offset="1" stopColor="#04060f" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height={height} fill="url(#shade)" />
    </Svg>
  );
});

/** The road behind the car, with the petrol station that comes in from the front. */
export function RoadScene({
  width,
  wheels,
  side,
  mirrored,
  s: way,
  v,
  still,
  litres,
  lamps,
}: {
  width: number;
  /** How far the car's wheels stand above the lower edge. */
  wheels: number;
  /** The car is seen from the side instead of from the front corner. */
  side: boolean;
  mirrored: boolean;
  /** The metres driven and the speed. */
  s: number;
  v: number;
  /** With Reduce Motion only the light changes. */
  still: boolean;
  /** What the pump has given, once the car is there. */
  litres?: string;
  /** The car has headlights to light the road with. */
  lamps: boolean;
}) {
  const view = side ? views.side : views.photo;
  const pictures = side ? scenes.side : scenes.photo;
  const scale = Math.max(1, width / WIDTH);
  const size = {
    width: WIDTH * scale,
    height: (WIDTH * scale * PICTURE.height) / PICTURE.width,
  };
  // Points for one pixel of the picture.
  const unit = size.width / PICTURE.width;
  const horizon = HORIZON * unit;
  const progress = way / TRIP;
  const night = nightAt(progress);
  const lit = stationLight(way);
  const speed = still ? 0 : Math.min(1, v / 20);
  const sky = skyAt(progress);
  // The far things only drift.
  const drift = still ? 0 : progress * 15;
  const paths = useMemo(
    () => roadPaths(view, still ? 0 : way, still ? 0 : v),
    [view, way, v, still],
  );
  const glow = project(view, -2.2, 0);
  const pool = project(view, 1.5, 2);

  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      style={[s.scene, { backgroundColor: sky }]}
    >
      <View
        style={{
          position: 'absolute',
          left: (width - size.width) / 2,
          bottom: wheels - ROAD_BELOW_WHEELS * scale,
          ...size,
          transform: [{ scaleX: mirrored ? -1 : 1 }],
        }}
      >
        <Still source={pictures.sunset} {...size} />
        <View style={[s.over, { opacity: night }]}>
          <Still source={pictures.night} {...size} />
        </View>
        <View
          style={{
            position: 'absolute',
            left: 0,
            top: -0.08 * horizon,
            width: size.width,
            height: 1.08 * horizon + 20 * unit,
            overflow: 'hidden',
          }}
        >
          <View style={{ transform: [{ translateX: drift }] }}>
            <Still
              source={pictures.sunset}
              width={1.08 * size.width}
              height={1.08 * size.height}
              left={-0.04 * size.width}
            />
            <View style={{ opacity: night }}>
              <Still
                source={pictures.night}
                width={1.08 * size.width}
                height={1.08 * size.height}
                left={-0.04 * size.width}
              />
            </View>
          </View>
        </View>
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: -0.08 * horizon - 1,
          }}
        >
          <Fade color={sky} from={1} to={0} height={120} />
        </View>
        <Svg
          width={size.width}
          height={BAND.height * unit}
          viewBox={`0 ${BAND.top} ${PICTURE.width} ${BAND.height}`}
          style={{ position: 'absolute', left: 0, top: BAND.top * unit }}
        >
          <Path
            d={paths.dashes}
            fill={blend([255, 214, 170], [165, 185, 230], night)}
            // Not opacity, which draws each path into a layer of its own.
            fillOpacity={0.62 - 0.32 * speed}
          />
          <Path
            d={paths.posts}
            fill={night > 0.5 ? '#101a2c' : '#3a202c'}
            fillOpacity={0.95 - 0.5 * speed}
          />
          {!!paths.streaks && (
            <Path
              d={paths.streaks}
              stroke={night > 0.5 ? '#aac3ff' : '#ffcda5'}
              strokeWidth={2.5}
              strokeLinecap="round"
              fill="none"
              strokeOpacity={0.14 * speed}
            />
          )}
          {speed * night > 0 &&
            paths.lights.map(({ d, color, opacity }, i) => (
              <Path key={i} d={d} fill={color} fillOpacity={opacity * speed * night} />
            ))}
        </Svg>
        {lit > 0 && (
          <View style={[s.over, { opacity: lit }]}>
            <Pool x={pool.x} y={pool.y} rx={1000} ry={200} color="#96c3ff" alpha={0.62} {...size} />
          </View>
        )}
        {(['shop', 'canopy', 'pumps'] satisfies StationLayer[]).map((layer) => (
          <Layer
            key={layer}
            view={view}
            layer={layer}
            source={pictures[layer]}
            size={size}
            unit={unit}
            // At rest they only fade in.
            offset={still ? 0 : way - TRIP}
            opacity={still ? lit : 1}
          />
        ))}
        {litres && <PumpDisplay view={view} litres={litres} mirrored={mirrored} unit={unit} />}
        {lamps && (
          <View style={[s.over, { opacity: lampsAt(progress) }]}>
            <Pool x={glow.x} y={glow.y} rx={460} ry={60} color="#e1eeff" alpha={0.3} {...size} />
          </View>
        )}
      </View>
      {/* The road runs out into the dark under the controls. */}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
        <Fade color={dark.bg} from={0} to={1} height={60} />
      </View>
    </View>
  );
}

function Layer({
  view,
  layer,
  source,
  size,
  unit,
  offset,
  opacity,
}: {
  view: Camera;
  layer: StationLayer;
  source: ImageSourcePropType;
  size: { width: number; height: number };
  unit: number;
  offset: number;
  opacity: number;
}) {
  // Not before the last stretch of road.
  const place = offset >= -30 && opacity > 0 ? stationLayer(view, layer, offset) : null;
  if (!place) return null;
  const { u, v } = STATION_LAYERS[layer];
  return (
    <View
      style={[
        s.over,
        size,
        {
          opacity,
          transformOrigin: [project(view, u, v).x * unit, HORIZON * unit, 0],
          transform: [{ translateX: place.x * unit }, { scale: place.scale }],
        },
      ]}
    >
      <Still source={source} {...size} />
    </View>
  );
}

/** The litres that have run into the tank, on the display of the pump. */
function PumpDisplay({
  view,
  litres,
  mirrored,
  unit,
}: {
  view: Camera;
  litres: string;
  /** The scene is turned around, but its text must not be. */
  mirrored: boolean;
  /** Points for one pixel of the picture. */
  unit: number;
}) {
  const at = pumpDisplay(view);
  // Only as large as the display, with room for a long number.
  const box = {
    x: at.x - at.height,
    y: at.y - at.height,
    width: at.width + 2 * at.height,
    height: at.height,
  };
  return (
    <Svg
      width={box.width * unit}
      height={box.height * unit}
      viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
      style={{ position: 'absolute', left: box.x * unit, top: box.y * unit }}
    >
      <Text
        x={0}
        y={0}
        transform={`translate(${at.x + at.width / 2} ${at.y - at.height * 0.18}) scale(${mirrored ? -1 : 1} 1)`}
        textAnchor="middle"
        fontSize={at.height * 0.9}
        fontWeight="700"
        fill="#06223c"
      >
        {litres}
      </Text>
    </Svg>
  );
}

type Point = { x: number; y: number };
/** The room around the picture that the headlights reach into. */
const REACH = 420;

/** The glow of the headlights at these places in the picture. */
const Glows = memo(function Glows({
  at,
  width,
  height,
  flash,
  rough,
}: {
  at: Point[];
  width: number;
  height: number;
  /** The wider light of one flash. */
  flash?: boolean;
  /** The places aren't exact, so there is no bright core to give them away. */
  rough?: boolean;
}) {
  // The light's sizes are in pixels of a road picture.
  const unit = width / PICTURE.width;
  const room = REACH * unit;
  return (
    <Svg
      width={width + 2 * room}
      height={height + 2 * room}
      style={{ position: 'absolute', left: -room, top: -room }}
    >
      <Defs>
        <Falloff id="beam" color="#e1eeff" alpha={flash ? 0.6 : 0.75} />
        <Falloff id="core" color="#ffffff" alpha={0.9} />
      </Defs>
      {at.flatMap(({ x, y }, i) =>
        (flash
          ? [{ fill: 'url(#beam)', r: 410 }]
          : [
              { fill: 'url(#beam)', r: 150 },
              { fill: 'url(#core)', r: 46 },
            ].slice(0, rough ? 1 : 2)
        ).map(({ fill, r }) => (
          <Ellipse
            key={i + fill}
            cx={x + room}
            cy={y + room}
            rx={r * unit}
            ry={r * unit}
            fill={fill}
          />
        )),
      )}
    </Svg>
  );
});

export type RoadHandle = {
  measureCar: (found: (place: Place) => void) => void;
};

/** The driver's car on the road, in its light, with turning wheels and headlights. */
export function RoadCar({
  ref,
  width,
  bodyType,
  name,
  photo,
  parts,
  s: way,
  v,
  still,
  full,
  onPhotoError,
}: {
  ref: Ref<RoadHandle>;
  width: number;
  bodyType: BodyType;
  name: string;
  /** The saved garage photo. Without one the body type is drawn. */
  photo?: { uri: string; stance: Stance };
  /** Where the photo's wheels and lamps are. Without this they stay still and dark. */
  parts?: MovingParts;
  s: number;
  v: number;
  still: boolean;
  /** The headlights flash once when the tank gets full. */
  full: boolean;
  onPhotoError: () => void;
}) {
  const drawing = DRAWINGS[bodyType];
  const stance = photo?.stance ?? sideStance;
  const ratio = photo ? 2 / 3 : drawing.aspect;
  const box = standingBox(stance, width, ratio, !photo);
  const { width: w, height: h } = box;
  const source = photo ? { uri: photo.uri } : drawing.source;
  const mirrored = !!photo && isMirrored(photo.stance);

  const wheels = useMemo(() => {
    if (!photo)
      return drawing.wheels.map(([x, y, r]) => ({
        hub: { x: x * w, y: y * w },
        // The hub and spokes only: the tyre and the arch above it stay still.
        radius: r * 0.74 * w,
        shape: { turn: 0, scaleX: 1, scaleY: 1, back: 0 },
      }));
    return (parts?.wheels ?? []).map(([x, y, r, stretch], i) => ({
      hub: { x: (x / 600) * w, y: (y / 400) * h },
      radius: (r / 600) * w,
      shape: wheelTransform(i === 0 ? 'near' : 'rear', stretch, mirrored),
    }));
  }, [photo, parts, drawing, w, h, mirrored]);
  const lamps = useMemo(
    () =>
      photo
        ? (parts?.lamps ?? []).map(([x, y]) => ({
            x: (x / 600) * w,
            y: (y / 400) * h,
          }))
        : [{ x: drawing.lamp[0] * w, y: drawing.lamp[1] * w }],
    [photo, parts, drawing, w, h],
  );

  const progress = way / TRIP;
  const night = nightAt(progress);
  const lit = stationLight(way);
  // Forward is counterclockwise for a car that looks left.
  const forward = mirrored ? 1 : -1;
  const angle = still ? 0 : (forward * rolled(way)) % (2 * Math.PI);
  const sweep = still ? 0 : forward * rolled(v / 60);

  const [flash] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!full) return;
    flash.setValue(1);
    const fade = Animated.timing(flash, {
      toValue: 0,
      duration: 600,
      useNativeDriver: true,
    });
    fade.start();
    return () => fade.stop();
  }, [full, flash]);

  const picture = useRef<ComponentRef<typeof View>>(null);
  useImperativeHandle(ref, () => ({
    measureCar: (found) =>
      picture.current?.measureInWindow((x, y, width, height) => found({ x, y, width, height })),
  }));

  return (
    <View
      style={{
        width,
        height: STANDING_HEIGHT,
        transform: [{ translateY: still ? 0 : bobAt(way, v) }],
      }}
    >
      <StandingCar
        source={source}
        label={name}
        stance={stance}
        width={width}
        ratio={ratio}
        road="night"
        side={!photo}
        tone={toneAt(night, lit, still ? 0 : lampPulse(way, v, night, lit))}
        onError={photo ? onPhotoError : undefined}
      >
        {wheels.map((wheel, i) => (
          <TurningWheel
            key={i}
            source={source}
            picture={box}
            {...wheel}
            angle={angle}
            sweep={sweep}
          />
        ))}
      </StandingCar>
      <View ref={picture} collapsable={false} pointerEvents="none" style={[s.over, box, s.light]}>
        <View style={{ opacity: lampsAt(progress) }}>
          <Glows at={lamps} width={w} height={h} rough={parts?.rough} />
        </View>
        <Animated.View style={[s.over, { opacity: flash }]}>
          <Glows at={lamps} width={w} height={h} flash />
        </Animated.View>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  scene: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: -1000,
    bottom: 0,
    overflow: 'hidden',
  },
  over: { position: 'absolute', left: 0, top: 0 },
  // Light adds to what it falls on.
  light: { mixBlendMode: 'screen' },
});
