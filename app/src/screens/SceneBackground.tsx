import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { scatter, type Road, type Scene } from './scenes';

/** Drawn by scripts/scenes, so they are free to use. */
export const sceneImages = {
  sunny: require('./scenes/sunny.jpg'),
  sunrise: require('./scenes/sunrise.jpg'),
  cloudy: require('./scenes/cloudy.jpg'),
  fog: require('./scenes/fog.jpg'),
  sunset: require('./scenes/sunset.jpg'),
  rain: require('./scenes/rain.jpg'),
  snow: require('./scenes/snow.jpg'),
  night: require('./scenes/night.jpg'),
  // The road of the rain, with nothing falling.
  overcast: require('./scenes/rain.jpg'),
};
/** The same roads seen straight from the side, for the drawn cars. */
const sideImages = {
  sunny: require('./scenes/sunny-side.jpg'),
  sunrise: require('./scenes/sunrise-side.jpg'),
  cloudy: require('./scenes/cloudy-side.jpg'),
  fog: require('./scenes/fog-side.jpg'),
  sunset: require('./scenes/sunset-side.jpg'),
  rain: require('./scenes/rain-side.jpg'),
  snow: require('./scenes/snow-side.jpg'),
  night: require('./scenes/night-side.jpg'),
  overcast: require('./scenes/rain-side.jpg'),
};
/** The colour at the top of each picture, which goes on above it. */
const skies = {
  sunny: '#1f4170',
  sunrise: '#52476c',
  cloudy: '#424e5c',
  fog: '#525b62',
  sunset: '#2b334f',
  rain: '#1e252d',
  snow: '#384c67',
  night: '#0c0e14',
  overcast: '#1e252d',
};

const IMAGE = { width: 402, height: 500 };
/** How far the wheels stand above the picture's lower edge. */
const ROAD_BELOW_WHEELS = 70;

/** The road behind its parent's content. The sky reaches up behind the status bar. */
export function SceneBackground({
  scene,
  width,
  wheels,
  side,
  mirrored,
}: {
  scene: Road;
  width: number;
  /** How far the car's wheels stand above the parent's lower edge. */
  wheels: number;
  /** The car is seen from the side instead of from the front corner. */
  side: boolean;
  /** The car faces the other way than in most photos. */
  mirrored: boolean;
}) {
  const scale = Math.max(1, width / IMAGE.width);
  const size = { width: IMAGE.width * scale, height: IMAGE.height * scale };
  return (
    <View
      pointerEvents="none"
      accessible={false}
      style={[s.scene, { backgroundColor: skies[scene] }]}
    >
      <Image
        accessible={false}
        source={(side ? sideImages : sceneImages)[scene]}
        style={[
          size,
          {
            position: 'absolute',
            left: (width - size.width) / 2,
            bottom: wheels - ROAD_BELOW_WHEELS * scale,
            transform: [{ scaleX: mirrored ? -1 : 1 }],
          },
        ]}
      />
    </View>
  );
}

const TILE = 520;
type Layer = {
  count: number;
  seed: number;
  /** Seconds for one tile. */
  seconds: number;
  /** How far it is blown sideways over one tile. */
  drift: number;
  opacity: number;
  /** The path of one drop or flake; `size` runs from 0 to 1. */
  shape: (x: number, y: number, size: number) => string;
  stroke?: number;
};

const dot = (x: number, y: number, r: number) =>
  `M${(x - r).toFixed(1)} ${y.toFixed(1)}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0`;
const streak = (length: number) => (x: number, y: number, size: number) => {
  const l = length * (0.6 + size * 0.8);
  return `M${x.toFixed(1)} ${y.toFixed(1)}l${(-l * 0.14).toFixed(1)} ${l.toFixed(1)}`;
};
const flake = (small: number, large: number) => (x: number, y: number, size: number) =>
  dot(x, y, Math.round((small + (large - small) * size * size) * 10) / 10);

const layers: Partial<Record<Scene, Layer[]>> = {
  rain: [
    {
      count: 90,
      seed: 11,
      seconds: 0.95,
      drift: -73,
      opacity: 0.26,
      shape: streak(17),
      stroke: 0.8,
    },
    {
      count: 34,
      seed: 29,
      seconds: 0.62,
      drift: -73,
      opacity: 0.38,
      shape: streak(32),
      stroke: 1.2,
    },
  ],
  snow: [
    { count: 80, seed: 5, seconds: 17, drift: 26, opacity: 0.6, shape: flake(0.7, 1.5) },
    { count: 34, seed: 17, seconds: 10.5, drift: -34, opacity: 0.82, shape: flake(1.2, 2.8) },
    { count: 9, seed: 41, seconds: 7, drift: 48, opacity: 0.5, shape: flake(3, 5) },
  ],
};

function Falling({ layer, width, still }: { layer: Layer; width: number; still: boolean }) {
  const { count, seed, seconds, drift, shape, stroke, opacity } = layer;
  const [fall] = useState(() => new Animated.Value(0));
  const margin = Math.abs(drift) + 20;
  const across = width + 2 * margin;
  // The same drops one tile higher, shifted back by the drift, so that the loop has no seam.
  const d = useMemo(
    () =>
      scatter(count, across, TILE, seed)
        .map(({ x, y, size }) => shape(x, y + TILE, size) + shape(x - drift, y, size))
        .join(''),
    [count, across, seed, drift, shape],
  );
  useEffect(() => {
    if (still) return;
    fall.setValue(0);
    const loop = Animated.loop(
      Animated.timing(fall, {
        toValue: 1,
        duration: seconds * 1000,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [fall, seconds, still]);
  return (
    <Animated.View
      style={{
        position: 'absolute',
        left: -margin,
        bottom: 0,
        opacity,
        transform: [
          { translateX: fall.interpolate({ inputRange: [0, 1], outputRange: [0, drift] }) },
          { translateY: fall.interpolate({ inputRange: [0, 1], outputRange: [0, TILE] }) },
        ],
      }}
    >
      <Svg width={across} height={2 * TILE}>
        {stroke ? (
          <Path d={d} stroke="#dcebfa" strokeWidth={stroke} strokeLinecap="round" />
        ) : (
          <Path d={d} fill="#fff" />
        )}
      </Svg>
    </Animated.View>
  );
}

/** Rain or snow in front of the car. It stands still with Reduce Motion. */
export function SceneWeather({
  scene,
  width,
  reduced,
}: {
  scene: Scene;
  width: number;
  reduced?: boolean;
}) {
  return (
    <View pointerEvents="none" style={s.weather}>
      {layers[scene]?.map((layer) => (
        <Falling key={scene + layer.seed} layer={layer} width={width} still={reduced !== false} />
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  scene: { position: 'absolute', left: 0, right: 0, bottom: 0, top: -1000, overflow: 'hidden' },
  weather: { position: 'absolute', left: 0, right: 0, bottom: 0, top: -120, overflow: 'hidden' },
});
