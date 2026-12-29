import { useMemo } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import type { Position } from '../tracking/trip';
import { useColors, useDark } from './colors';
import { regionFor, thinned, type Edges } from './route';
import { EndMark, Pin, PIN_HEIGHT } from './tripParts';

/** Cyprus, where no trip says better. */
const ISLAND = { latitude: 35.12, longitude: 33.4, latitudeDelta: 1.7, longitudeDelta: 2.2 };

/** The roads that were driven, on Apple's map: it is free and asks for no key. */
export function TripMap({
  routes,
  width,
  height,
  edges,
  still = false,
  style,
}: {
  routes: readonly { points: readonly Position[]; muted?: boolean }[];
  width: number;
  height: number;
  /** How much of its edges is covered, or should stay free of the roads. */
  edges: Edges;
  /** It can't be moved, and follows the routes. */
  still?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const c = useColors();
  const dark = useDark();
  const { top, right, bottom, left } = edges;
  const shown = useMemo(
    () =>
      routes
        .filter(({ points }) => points.length > 1)
        .map(({ points, muted }) => ({ points: thinned(points), muted })),
    [routes],
  );
  const region = useMemo(
    () =>
      regionFor(
        shown.flatMap(({ points }) => points),
        { width, height, edges: { top, right, bottom, left } },
      ) ?? ISLAND,
    [shown, width, height, top, right, bottom, left],
  );
  const covered = { top: 0, right: 0, bottom, left: 0 };
  return (
    <View pointerEvents={still ? 'none' : 'auto'} style={[{ width, height }, style]}>
      <MapView
        style={{ width, height }}
        {...(still ? { region } : { initialRegion: region })}
        userInterfaceStyle={dark ? 'dark' : 'light'}
        showsPointsOfInterests={!still}
        rotateEnabled={false}
        pitchEnabled={false}
        // Apple's name has to stay in sight.
        appleLogoInsets={covered}
        legalLabelInsets={covered}
      >
        {shown.map(({ points, muted }, i) => {
          const color = muted ? c.muted : c.accent;
          return [
            <Polyline
              key={'edge' + i}
              coordinates={points}
              strokeColor={c.panel}
              strokeWidth={9}
              lineCap="round"
              lineJoin="round"
              zIndex={2 * i}
            />,
            <Polyline
              key={'road' + i}
              coordinates={points}
              strokeColor={color}
              strokeWidth={5}
              lineCap="round"
              lineJoin="round"
              zIndex={2 * i + 1}
            />,
          ];
        })}
        {shown.flatMap(({ points, muted }, i) =>
          [points[0], points[points.length - 1]].map((point, end) => (
            <Marker
              key={`${i}:${end}:${muted}:${dark}`}
              coordinate={point}
              // Apple's map centres the mark on its point, but the pin stands on its tip.
              centerOffset={{ x: 0, y: end ? -PIN_HEIGHT / 2 : 0 }}
              tracksViewChanges={false}
              zIndex={end}
            >
              {end ? <Pin muted={muted} /> : <EndMark color={muted ? c.muted : c.accent} />}
            </Marker>
          )),
        )}
      </MapView>
    </View>
  );
}
