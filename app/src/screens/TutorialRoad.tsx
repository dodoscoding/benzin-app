import { type ComponentRef, type Ref, useImperativeHandle, useMemo, useRef, useState } from 'react';
import { Image, StyleSheet, View, type GestureResponderEvent } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop, Text } from 'react-native-svg';
import type { BodyType } from '../db/rules';
import { useColors, useScenery } from './colors';
import type { Stance } from './stance';
import { roadCar, turnedOnRoad } from './tutorialExample';
import type { Place } from './widgetExample';

/**
 * The drawings of the cars, and where their wheels and filler cap are, as shares of the width:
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
    cap: [0.87, 0.1],
  },
  hatchback: {
    source: require('./cars/hatchback.png'),
    aspect: 420 / 1026,
    wheels: [
      [0.204, 0.32, 0.086],
      [0.85, 0.32, 0.086],
    ],
    cap: [0.88, 0.17],
  },
  suv: {
    source: require('./cars/suv.png'),
    aspect: 438 / 1040,
    wheels: [
      [0.194, 0.326, 0.089],
      [0.807, 0.326, 0.089],
    ],
    cap: [0.85, 0.165],
  },
};
// The garage photos' size, and where their filler cap roughly is.
const PHOTO_ASPECT = 2 / 3;
const PHOTO_CAP = [0.8, 0.33];

/** The road passes by this many widths over the whole drive, and a finger covers this much. */
const WORLD = 3.2,
  TRAVEL = 0.62;
const ROAD = 46,
  DASH = 56,
  // The hills repeat after this many points.
  HILL = 400,
  STATION = { width: 230, height: 158, bottom: 40 };

/** Hills as wide as the scene and one repeat more, so that they can slide by. */
function hills(width: number, height: number, waves: number) {
  let d = 'M0 ' + height;
  for (let x = 0; x <= width + HILL + 8; x += 8) {
    const turn = (x / HILL) * Math.PI * 2;
    const y = height * (0.5 - Math.sin(turn * waves) * 0.24 - Math.sin(turn * (waves + 3)) * 0.13);
    d += 'L' + x + ' ' + y.toFixed(1);
  }
  return d + 'L' + (width + HILL + 8) + ' ' + height + 'Z';
}

export type RoadHandle = { measureCar: (found: (place: Place) => void) => void };

/** The road seen from the side, with the petrol station that comes in from the right. */
export function TutorialRoad({
  ref,
  bodyType,
  name,
  photo,
  at,
  km,
  still,
  pouring,
  onDrive,
  onSideways,
  onPhotoError,
}: {
  ref: Ref<RoadHandle>;
  bodyType: BodyType;
  name: string;
  /** The saved garage photo. Without one the body type is drawn. */
  photo?: { uri: string; stance: Stance };
  /** How far along the road the car is, from 0 to 1. */
  at: number;
  km: number;
  /** With Reduce Motion, only what the finger moves does. */
  still: boolean;
  /** The hose reaches the car. */
  pouring: boolean;
  /** Set while the car can be driven. */
  onDrive?: (to: number) => void;
  onSideways: (active: boolean) => void;
  onPhotoError: () => void;
}) {
  const c = useColors();
  const scenery = useScenery();
  const [size, setSize] = useState({ width: 0, height: 0 });
  const scene = useRef<ComponentRef<typeof View>>(null);
  const touch = useRef<{
    id: number | string;
    from: { x: number; y: number };
    start: number;
    sideways: boolean;
  } | null>(null);

  const drawing = DRAWINGS[bodyType];
  const aspect = photo ? PHOTO_ASPECT : drawing.aspect;
  const car = roadCar(size, aspect, photo?.stance.near.y);
  const turned = turnedOnRoad(photo?.stance);
  const x = car.start + (car.stop - car.start) * at;
  const world = size.width * WORLD;
  const driven = still ? 0 : at * world;
  // Smaller on a low scene, so that its roof stays inside.
  const k = Math.max(0, Math.min(1, (size.height - STATION.bottom - 4) / STATION.height));
  const station = car.stop - 62 * k + (1 - at) * world;
  const far = useMemo(() => hills(size.width, 90, 2), [size.width]);
  const near = useMemo(() => hills(size.width, 48, 3), [size.width]);
  // The wheels roll by the way over the ground, which includes the car's own move.
  const roll = still ? 0 : (driven + x - car.start) / (car.width * 0.07 || 1);

  useImperativeHandle(ref, () => ({
    // The car is moved by a transform, so its place is worked out from the scene's.
    measureCar: (found) =>
      scene.current?.measureInWindow((left, top) =>
        found({ x: left + x, y: top + car.top, width: car.width, height: car.height }),
      ),
  }));

  // Another finger may be on the road too, so look for the one that holds the car.
  const heldIn = ({ nativeEvent }: GestureResponderEvent) =>
    nativeEvent.changedTouches.find((t) => t.identifier === touch.current?.id);
  const release = () => {
    if (touch.current?.sideways) onSideways(false);
    touch.current = null;
  };
  const released = (event: GestureResponderEvent) => {
    if (heldIn(event)) release();
  };

  const [capX, capY] = photo ? PHOTO_CAP : drawing.cap;
  // On the screen the cap is on the left, whichever way the picture looks.
  const cap = { x: x + (1 - capX) * car.width, y: car.top + capY * car.width };
  const pump = { x: station + 88 * k, y: size.height - STATION.bottom - 60 * k };

  return (
    <View
      ref={scene}
      accessible
      accessibilityRole={onDrive ? 'adjustable' : 'image'}
      accessibilityLabel={onDrive ? 'Arabayı istasyona sür' : name + ' istasyonda'}
      accessibilityValue={onDrive ? { text: 'Menzil yaklaşık ' + km + ' km' } : undefined}
      // Only forward: there is nothing to do on 'decrement'.
      accessibilityActions={onDrive ? [{ name: 'increment' }, { name: 'decrement' }] : undefined}
      onAccessibilityAction={({ nativeEvent }) => {
        if (nativeEvent.actionName === 'increment') onDrive?.(at + 0.1);
      }}
      onLayout={({ nativeEvent: { layout } }) =>
        setSize({ width: layout.width, height: layout.height })
      }
      style={s.scene}
      // Touch events, as on the tank bar.
      onTouchStart={({ nativeEvent: e }) => {
        // A second finger doesn't take the car from the one that is dragging it.
        const dragging =
          touch.current?.sideways && e.touches.some((t) => t.identifier === touch.current?.id);
        if (!onDrive || dragging) return;
        release();
        const from = { x: e.pageX, y: e.pageY };
        touch.current = { id: e.identifier, from, start: at, sideways: false };
      }}
      onTouchMove={(event) => {
        const held = touch.current,
          e = heldIn(event);
        if (!held || !e || !onDrive) return;
        if (!held.sideways) {
          // Decide once, before the page starts scrolling, which iOS does after about 10 points.
          const across = Math.abs(e.pageX - held.from.x),
            along = Math.abs(e.pageY - held.from.y);
          if (along > 4 && along >= across) return release();
          if (across <= 4) return;
          held.sideways = true;
          onSideways(true);
        }
        onDrive(held.start + (e.pageX - held.from.x) / (size.width * TRAVEL));
      }}
      onTouchEnd={released}
      onTouchCancel={released}
    >
      {size.width > 0 && (
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width={size.width} height={size.height}>
            <Defs>
              <LinearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={scenery.sky} />
                <Stop offset="1" stopColor={c.bg} />
              </LinearGradient>
            </Defs>
            <Rect width={size.width} height={size.height} fill="url(#sky)" />
          </Svg>
          {[
            { d: far, height: 90, color: scenery.far, speed: 0.15 },
            { d: near, height: 48, color: scenery.near, speed: 0.4 },
          ].map((hill) => (
            <View
              key={hill.height}
              style={[s.hills, { transform: [{ translateX: -((driven * hill.speed) % HILL) }] }]}
            >
              <Svg width={size.width + HILL + 8} height={hill.height}>
                <Path d={hill.d} fill={hill.color} />
              </Svg>
            </View>
          ))}
          <View style={[s.road, { backgroundColor: scenery.road }]}>
            <View style={[s.dashes, { transform: [{ translateX: -(driven % DASH) }] }]}>
              {Array.from({ length: Math.ceil(size.width / DASH) + 1 }, (_, i) => (
                <View key={i} style={[s.dash, { backgroundColor: scenery.dash }]} />
              ))}
            </View>
          </View>
          <View style={[s.station, { transform: [{ translateX: station }] }]}>
            <Svg width={STATION.width * k} height={STATION.height * k} viewBox="0 0 230 158">
              <Rect x={10} y={14} width={210} height={22} rx={5} fill={c.accent} />
              <Text
                x={115}
                y={30}
                textAnchor="middle"
                fontSize={13}
                fontWeight="700"
                fill={c.onAccent}
              >
                BENZİN
              </Text>
              <Path d="M28 36h9v122h-9zM193 36h9v122h-9z" fill={c.muted} />
              <Rect
                x={52}
                y={78}
                width={36}
                height={80}
                rx={6}
                fill={c.panel}
                stroke={c.line}
                strokeWidth={2}
              />
              <Rect x={59} y={86} width={22} height={16} rx={3} fill={c.accent} />
            </Svg>
          </View>
          <View
            style={{
              position: 'absolute',
              left: 0,
              top: car.top,
              width: car.width,
              height: car.height,
              transform: [{ translateX: x }],
            }}
          >
            <View style={[s.shadow, { top: (photo?.stance.near.y ?? 1) * car.height - 4 }]} />
            <View style={{ transform: [{ scaleX: turned ? -1 : 1 }] }}>
              <Image
                source={photo ? { uri: photo.uri } : drawing.source}
                onError={photo ? onPhotoError : undefined}
                style={{ width: car.width, height: car.height }}
              />
              {!photo &&
                drawing.wheels.map(([wx, wy, wr]) => {
                  // The hub and spokes only: the tyre and the arch above it stay still.
                  const r = wr * 0.74 * car.width;
                  return (
                    <View
                      key={wx}
                      style={{
                        position: 'absolute',
                        overflow: 'hidden',
                        left: wx * car.width - r,
                        top: wy * car.width - r,
                        width: 2 * r,
                        height: 2 * r,
                        borderRadius: r,
                        // Turned around with the picture, so this way is forward.
                        transform: [{ rotate: -roll + 'rad' }],
                      }}
                    >
                      <Image
                        source={drawing.source}
                        style={{
                          position: 'absolute',
                          left: r - wx * car.width,
                          top: r - wy * car.width,
                          width: car.width,
                          height: car.height,
                        }}
                      />
                    </View>
                  );
                })}
            </View>
          </View>
          {pouring && (
            <Svg width={size.width} height={size.height} style={s.hose}>
              <Path
                d={
                  `M${pump.x} ${pump.y}C${pump.x + 16} ${pump.y + 34} ` +
                  `${cap.x - 26} ${cap.y + 30} ${cap.x} ${cap.y}`
                }
                fill="none"
                stroke={c.text}
                strokeWidth={4}
                strokeLinecap="round"
              />
            </Svg>
          )}
        </View>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  scene: {
    flexGrow: 1,
    minHeight: 130,
    maxHeight: 340,
    marginHorizontal: -22,
    marginVertical: 8,
    overflow: 'hidden',
  },
  hills: { position: 'absolute', left: 0, bottom: ROAD },
  road: { position: 'absolute', left: 0, right: 0, bottom: 0, height: ROAD },
  dashes: { position: 'absolute', top: 27, left: 0, flexDirection: 'row', gap: 30 },
  dash: { width: 26, height: 3 },
  station: { position: 'absolute', left: 0, bottom: STATION.bottom },
  shadow: {
    position: 'absolute',
    left: '8%',
    right: '8%',
    height: 8,
    borderRadius: 4,
    backgroundColor: '#0005',
  },
  hose: { position: 'absolute', left: 0, top: 0 },
});
