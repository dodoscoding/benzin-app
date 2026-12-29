import { useEffect, useMemo, useRef } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import type { RoutePoint } from '../tracking/trip';
import { useColors, useDark } from './colors';
import { regionFor, thinned, type Edges } from './route';
import { speedRuns, speeds } from './speed';
import { EndMark, Pin, PIN_HEIGHT } from './tripParts';

/** Cyprus, where no trip says better. */
const ISLAND = { latitude: 35.12, longitude: 33.4, latitudeDelta: 1.7, longitudeDelta: 2.2 };

export type Road = {
  points: readonly RoutePoint[];
  /** From another car. */
  muted?: boolean;
  /** Thin and without its ends, behind the road that is looked at. The map doesn't make room for it. */
  aside?: boolean;
  /** In the colours of its speeds, where they are known. */
  bySpeed?: boolean;
};

/** The roads that were driven, on Apple's map: it is free and asks for no key. */
export function TripMap({
  routes,
  width,
  height,
  edges,
  covered = 0,
  still = false,
  satellite = false,
  focus = 0,
  style,
}: {
  routes: readonly Road[];
  width: number;
  height: number;
  /** How much of its edges is covered, or should stay free of the roads. */
  edges: Edges;
  /** How much is covered at the bottom, where Apple's name has to stay in sight. */
  covered?: number;
  /** It can't be moved, and follows the routes. */
  still?: boolean;
  satellite?: boolean;
  /** Another number brings a map that was moved back to its roads. */
  focus?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const dark = useDark() || satellite;
  const map = useRef<MapView>(null);
  const { top, right, bottom, left } = edges;
  const shown = useMemo(
    () =>
      routes
        .filter(({ points }) => points.length > 1)
        .sort((a, b) => Number(b.aside ?? false) - Number(a.aside ?? false))
        .map((road) => {
          const points = thinned(road.points);
          return { ...road, points, runs: road.bySpeed ? speedRuns(points) : null };
        }),
    [routes],
  );
  const region = useMemo(
    () =>
      regionFor(
        shown.filter(({ aside }) => !aside).flatMap(({ points }) => points),
        { width, height, edges: { top, right, bottom, left } },
      ) ?? ISLAND,
    [shown, width, height, top, right, bottom, left],
  );
  const placed = useRef(false);
  useEffect(() => {
    if (placed.current && !still) map.current?.animateToRegion(region, 450);
    placed.current = true;
  }, [region, focus, still]);
  // Apple's map puts a new line over the others, whatever its place here. So when another road comes to
  // the front, new keys add all of them again in order.
  const order = shown.map(({ points: [p], aside }) => `${p.latitude}${aside}`).join();
  const insets = { top: 0, right: 0, bottom: covered, left: 0 };
  const edge = dark ? '#0b1a30' : '#ffffff';
  const line = (
    key: string,
    points: readonly RoutePoint[],
    color: string,
    w: number,
    z: number,
  ) => (
    <Polyline
      key={order + key}
      coordinates={points as RoutePoint[]}
      strokeColor={color}
      strokeWidth={w}
      lineCap="round"
      lineJoin="round"
      zIndex={z}
    />
  );
  return (
    <View pointerEvents={still ? 'none' : 'auto'} style={[{ width, height }, style]}>
      <MapView
        ref={map}
        style={{ width, height }}
        {...(still ? { region } : { initialRegion: region })}
        mapType={satellite ? 'hybrid' : 'standard'}
        userInterfaceStyle={dark ? 'dark' : 'light'}
        showsPointsOfInterests={!still}
        rotateEnabled={false}
        pitchEnabled={false}
        appleLogoInsets={insets}
        legalLabelInsets={insets}
      >
        {shown.map(({ points, muted, aside, runs }, i) => {
          const z = (aside ? 0 : 100) + 2 * i;
          if (aside)
            return line('road' + i, points, satellite ? '#ffffffb0' : c.muted + 'b0', 3, z);
          return [
            line('edge' + i, points, edge, 9, z),
            ...(runs
              ? runs.map((run, j) =>
                  line(`run${i}:${j}`, run.points, speeds[run.band].color, 5, z + 1),
                )
              : [line('road' + i, points, muted ? c.muted : c.accent, 5, z + 1)]),
          ];
        })}
        {shown.flatMap(({ points, muted, aside }, i) =>
          aside
            ? []
            : [points[0], points[points.length - 1]].map((point, end) => (
                <Marker
                  // A new key draws the mark again, as it doesn't follow changes.
                  key={`${i}:${end}:${muted}:${dark}:${point.latitude}:${point.longitude}`}
                  coordinate={point}
                  // Apple's map centres the mark on its point, but the pin stands on its tip.
                  centerOffset={{ x: 0, y: end ? -PIN_HEIGHT / 2 : 0 }}
                  tracksViewChanges={false}
                  zIndex={200 + end}
                >
                  {end ? <Pin muted={muted} /> : <EndMark color={muted ? c.muted : c.accent} />}
                </Marker>
              )),
        )}
      </MapView>
    </View>
  );
}
