import { useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import type { Position, RoutePoint } from '../tracking/trip';
import { useColors, useDark } from './colors';
import { keepRegion } from './keepRegion';
import { googleMap } from './mapProvider';
import { endKinds, marksFor, OwnPlaces, stopMarks } from './marks';
import { regionFor, thinned, type Edges } from './route';
import { speedRuns, speeds } from './speed';
import { Pin, PIN_HEIGHT, PlaceMark, StartMark, StopSign } from './tripParts';

/** Cyprus, where no trip says better. */
const ISLAND = { latitude: 35.12, longitude: 33.4, latitudeDelta: 1.7, longitudeDelta: 2.2 };

/** Brings the map's own name in line with the texts below it. */
const NAME_LEFT = 12;
/** Apple's name and a gap, so that its “Legal” stands beside it and not on it. */
const NAME_WIDTH = 62;

export type Road = {
  points: readonly RoutePoint[];
  /** From another car. */
  muted?: boolean;
  /** Thin and without its ends, behind the road that is looked at. The map doesn't make room for it. */
  aside?: boolean;
  /** In the colours of its speeds, where they are known. */
  bySpeed?: boolean;
};

/** The least distance between two marks, in points of the screen. */
const APART = 30;

/** An end of a trip, or a place beside it. */
function Mark({
  google,
  at,
  pin,
  z,
  children,
}: {
  google: boolean;
  at: Position;
  pin: boolean;
  z: number;
  children: ReactNode;
}) {
  // Google's map takes a picture of the mark, which is empty until the mark was drawn. After that
  // it has to stop, as it would take a new one for every frame.
  const [drawing, setDrawing] = useState(google);
  useEffect(() => {
    if (!drawing) return;
    const timer = setTimeout(() => setDrawing(false), 1000);
    return () => clearTimeout(timer);
  }, [drawing]);
  return (
    <Marker
      coordinate={at}
      // The pin stands on its tip. The first is for Google's map, the second for Apple's.
      anchor={{ x: 0.5, y: pin ? 1 : 0.5 }}
      centerOffset={{ x: 0, y: pin ? -PIN_HEIGHT / 2 : 0 }}
      tracksViewChanges={drawing}
      zIndex={z}
    >
      {children}
    </Marker>
  );
}

/**
 * The roads that were driven, on Google's map or else on Apple's. Never give it a `googleMapId`:
 * without one Google's map costs nothing, however often it is opened.
 *
 * A small one is always Apple's: its name is smaller than Google's, which may not be made smaller
 * or covered.
 */
export function TripMap({
  routes,
  width,
  height,
  edges,
  covered = 0,
  small = false,
  satellite = false,
  focus = 0,
  style,
}: {
  routes: readonly Road[];
  width: number;
  height: number;
  /** How much of its edges is covered, or should stay free of the roads. */
  edges: Edges;
  /** How much is covered at the bottom, where the map's own name has to stay in sight. */
  covered?: number;
  /** It can't be moved, and follows the routes. */
  small?: boolean;
  satellite?: boolean;
  /** Another number brings a map that was moved back to its roads. */
  focus?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const google = googleMap && !small;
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
        // Google's map fits a region into what its padding leaves free, and Apple's into all of it.
        google
          ? {
              width: width - NAME_LEFT,
              height: height - covered,
              edges: { top, right, bottom: bottom - covered, left: left - NAME_LEFT },
            }
          : { width, height, edges: { top, right, bottom, left } },
      ) ?? ISLAND,
    [shown, width, height, top, right, bottom, left, covered, google],
  );
  const keep = useMemo(() => keepRegion(region), [region]);
  const places = useContext(OwnPlaces);
  const stops = useMemo(
    // From all the points: a thinned road can lack the ones of a stop.
    () => routes.filter(({ aside }) => !aside).flatMap(({ points }) => stopMarks(points, places)),
    [routes, places],
  );
  const marks = useMemo(
    () =>
      marksFor(
        shown.filter(({ aside }) => !aside).map(({ points }) => points),
        region,
        { places, apart: APART / width, stops },
      ),
    [shown, region, places, width, stops],
  );
  const placed = useRef(false);
  useEffect(() => {
    if (placed.current) map.current?.animateToRegion(region, small ? 0 : 450);
    placed.current = true;
  }, [region, focus, small]);
  // Apple's map puts a new line over the others, whatever its place here. So when another road comes to
  // the front, new keys add all of them again in order.
  const order = shown.map(({ points: [p], aside }) => `${p.latitude}${aside}`).join();
  const insets = { top: 0, right: 0, bottom: covered, left: NAME_LEFT };
  // White around the road makes it stand out on a small dark map.
  const edge = dark && !small ? '#0b1a30' : '#ffffff';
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
    <View pointerEvents={small ? 'none' : 'auto'} style={[{ width, height }, style]}>
      <MapView
        ref={map}
        provider={google ? 'google' : undefined}
        style={{ width, height }}
        initialRegion={region}
        onMapReady={small ? () => map.current?.animateToRegion(region, 0) : undefined}
        onRegionChangeComplete={
          small
            ? (seen) => {
                const to = keep(seen);
                if (to) map.current?.animateToRegion(to, 0);
              }
            : undefined
        }
        mapType={satellite ? 'hybrid' : 'standard'}
        userInterfaceStyle={dark ? 'dark' : 'light'}
        showsBuildings
        showsPointsOfInterests
        rotateEnabled={false}
        pitchEnabled={false}
        mapPadding={google ? insets : undefined}
        paddingAdjustmentBehavior="never"
        // A small map is not covered, and keeps the places that Apple gives them.
        appleLogoInsets={small ? undefined : insets}
        legalLabelInsets={small ? undefined : { ...insets, left: NAME_LEFT + NAME_WIDTH }}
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
        {marks.map(({ kind, latitude, longitude }) => (
          <Mark
            key={`${kind}:${latitude}:${longitude}`}
            google={google}
            at={{ latitude, longitude }}
            pin={false}
            z={kind === 'station' ? 150 : 160}
          >
            <PlaceMark kind={kind} />
          </Mark>
        ))}
        {stops.map((stop) => (
          <Mark
            key={`stop:${stop.from}:${stop.until}:${stop.kind}:${stop.icon}`}
            google={google}
            at={{ latitude: stop.latitude, longitude: stop.longitude }}
            pin={false}
            z={180}
          >
            <StopSign {...stop} small={small} />
          </Mark>
        ))}
        {shown.flatMap(({ points, muted, aside }, i) => {
          if (aside) return [];
          const kinds = endKinds(points, places);
          return [points[0], points[points.length - 1]].map((point, end) => (
            <Mark
              // A new key draws the mark again, as it doesn't follow changes.
              key={`${i}:${end}:${muted}:${dark}:${kinds[end]}:${point.latitude}:${point.longitude}`}
              google={google}
              at={point}
              pin={end === 1}
              z={200 + end}
            >
              {end ? (
                <Pin kind={kinds[1]} muted={muted} />
              ) : (
                <StartMark kind={kinds[0]} muted={muted} />
              )}
            </Mark>
          ));
        })}
      </MapView>
    </View>
  );
}
