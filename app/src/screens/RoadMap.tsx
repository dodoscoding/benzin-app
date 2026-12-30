import { useContext, useMemo, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker, Polygon, Polyline } from 'react-native-maps';
import { t } from '../i18n';
import { placeIcon } from '../places/placeIcon';
import { savedPlaceAt } from '../places/visits';
import type { Position, RoutePoint } from '../tracking/trip';
import { keepRegion, type Region } from './keepRegion';
import { Icon } from './MainScreen';
import { OwnPlaces, stopMarks } from './marks';
import { labelPlace, smoothed } from './roadLine';
import { regionFor } from './route';
import { fastest, speedRuns, speeds } from './speed';
import type { TripLook } from './tripLook';
import { Pin, PIN_HEIGHT, StopSign, Txt } from './tripParts';

/** Room for the marks around the road. The texts of the card are to the left of it. */
const EDGES = { right: 34, bottom: 36 };
/** A pin stands on the end of the road, a dot lies on it. */
const TOP = { colour: 58, satellite: 32 };
/** The part of the card that the texts take. */
const TEXTS = 0.61;
/** Apple's name stands at the right of the texts, its “Legal” beside it. Neither may be covered. */
const NAME_FROM_BOTTOM = 20;
const NAME_WIDTH = 78;
const LABEL = { width: 82, height: 22 };
/** From the middle of the point to the label's far end. */
const REACH = LABEL.width + 10;
/** How far above or below its point the label may stand. */
const RISE = 22;
const INK = '#10151d';

const WHITE = '#ffffff';
/** The road where no speeds are known, and that of another car. */
const PLAIN = '#4aa5ff';
const MUTED = '#8a94a0';

/** The corners of an area that covers the region however the map is laid out. */
const around = ({ latitude, longitude, latitudeDelta: h, longitudeDelta: w }: Region) =>
  [
    [-1, -1],
    [-1, 1],
    [1, 1],
    [1, -1],
  ].map(([y, x]) => ({ latitude: latitude + y * h, longitude: longitude + x * w }));

/**
 * The road of a trip in the colours of its speeds, behind the texts of its card: on Apple's satellite
 * photo, or on its dark map. Nobody can move it.
 * It is always Apple's: its name is smaller than Google's, which may not be made smaller or covered.
 */
export function RoadMap({
  route,
  look,
  muted,
  width,
  height,
}: {
  route: readonly RoutePoint[];
  look: TripLook;
  /** From another car. */
  muted: boolean;
  width: number;
  height: number;
}) {
  const places = useContext(OwnPlaces);
  const map = useRef<MapView>(null);
  const left = Math.round(width * TEXTS);
  const region = useMemo(
    () => regionFor(route, { width, height, edges: { ...EDGES, top: TOP[look], left } })!,
    [route, look, width, height, left],
  );
  const keep = useMemo(() => keepRegion(region), [region]);
  const runs = useMemo(
    () =>
      (speedRuns(route) ?? [{ band: null, points: route }]).map(({ band, points }) => ({
        color: band === null ? PLAIN : speeds[band].color,
        points: smoothed(points, region, width),
      })),
    [route, region, width],
  );
  const road = useMemo(() => runs.flatMap(({ points }) => points), [runs]);
  const stops = useMemo(() => stopMarks(route, places), [route, places]);
  const top = useMemo(() => {
    const top = muted || look === 'colour' ? null : fastest(route);
    if (!top) return null;
    const size = { ...LABEL, width: REACH, rise: RISE };
    const place = labelPlace(top.point, route, region, { width, height, from: left - 74 }, size);
    return place && { ...top, ...place };
  }, [route, region, look, muted, width, height, left]);
  const drawn = (
    key: string,
    color: string,
    w: number,
    z: number,
    coordinates: readonly Position[] = road,
  ) => (
    <Polyline
      key={key}
      coordinates={coordinates as Position[]}
      strokeColor={color}
      strokeWidth={w}
      lineCap="round"
      lineJoin="round"
      zIndex={z}
    />
  );
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <MapView
        ref={map}
        style={{ width, height }}
        initialRegion={region}
        onMapReady={() => map.current?.animateToRegion(region, 0)}
        onRegionChangeComplete={(seen) => {
          const to = keep(seen);
          if (to) map.current?.animateToRegion(to, 0);
        }}
        mapType={look === 'satellite' ? 'satellite' : 'mutedStandard'}
        showsPointsOfInterests={false}
        userInterfaceStyle="dark"
        rotateEnabled={false}
        pitchEnabled={false}
        paddingAdjustmentBehavior="never"
        appleLogoInsets={{ top: height - NAME_FROM_BOTTOM, left, right: 0, bottom: 0 }}
        legalLabelInsets={{
          top: height - NAME_FROM_BOTTOM,
          left: left + NAME_WIDTH,
          right: 0,
          bottom: 0,
        }}
      >
        {look === 'satellite' && (
          // Darker, so that the line stands out. On the map, as nothing may lie over Apple's name.
          <Polygon
            coordinates={around(region)}
            fillColor="rgba(4,8,14,0.34)"
            strokeColor="rgba(0,0,0,0)"
            strokeWidth={0}
            zIndex={1}
          />
        )}
        {drawn('shadow', '#04101f59', 12, 2)}
        {drawn('edge', WHITE, 8.5, 3)}
        {runs.map(({ color, points }, i) =>
          drawn('run' + i, muted ? MUTED : color, 5, 4 + i, points),
        )}
        {top && (
          <Marker
            key={`top:${look}:${top.side}:${top.rise}`}
            coordinate={top.point}
            anchor={{ x: 0.5, y: 0.5 }}
            centerOffset={{ x: ((top.side === 'right' ? 1 : -1) * (REACH - POINT)) / 2, y: 0 }}
            zIndex={500}
          >
            <View style={[s.top, top.side === 'left' && s.turned]}>
              <View style={[s.point, { backgroundColor: INK }]} />
              <View
                style={[
                  s.label,
                  top.rise > 0 && { marginBottom: 2 * RISE },
                  top.rise < 0 && { marginTop: 2 * RISE },
                ]}
              >
                <Txt kind="small" color={WHITE} allowFontScaling={false} style={s.kmh}>
                  {top.kmh}
                  <Txt kind="small" color="#cfd9e5" allowFontScaling={false} style={s.unit}>
                    {' ' + t('km/sa')}
                  </Txt>
                </Txt>
              </View>
            </View>
          </Marker>
        )}
        {stops.map((stop) => (
          <Marker
            key={`stop:${stop.from}:${stop.until}:${stop.kind}:${stop.icon}`}
            coordinate={{ latitude: stop.latitude, longitude: stop.longitude }}
            anchor={{ x: 0.5, y: 0.5 }}
            zIndex={550}
          >
            <StopSign {...stop} small />
          </Marker>
        ))}
        {[route[0], route[route.length - 1]].map((at, i) => {
          const place = savedPlaceAt(at, places);
          const pin = look === 'colour' && i === 1;
          return (
            <Marker
              // A new key draws the mark again, as it doesn't follow changes.
              key={`${i}:${look}:${muted}:${place?.kind}:${place?.icon}`}
              coordinate={at}
              anchor={{ x: 0.5, y: pin ? 1 : 0.5 }}
              centerOffset={{ x: 0, y: pin ? -PIN_HEIGHT / 2 : 0 }}
              zIndex={600 + i}
            >
              {pin ? (
                <Pin kind={place?.kind} icon={place?.icon} muted={muted} />
              ) : place ? (
                <View style={s.place}>
                  <Icon name={placeIcon(place.kind, place.icon)} color={INK} size={15} />
                </View>
              ) : (
                <View style={[s.end, i === 0 && { backgroundColor: INK }]} />
              )}
            </Marker>
          );
        })}
      </MapView>
    </View>
  );
}

/** The width of the point where the trip was fastest. */
const POINT = 9;

const s = StyleSheet.create({
  end: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 3,
    borderColor: WHITE,
    backgroundColor: WHITE,
  },
  place: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: WHITE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  top: {
    width: REACH,
    height: LABEL.height + 2 * RISE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  turned: { flexDirection: 'row-reverse' },
  point: {
    width: POINT,
    height: POINT,
    borderRadius: POINT / 2,
    borderWidth: 2,
    borderColor: WHITE,
  },
  label: {
    width: LABEL.width - POINT + 4,
    height: LABEL.height,
    borderRadius: LABEL.height / 2,
    backgroundColor: '#0b1119d9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kmh: { fontSize: 12, lineHeight: 16, fontWeight: '700', fontVariant: ['tabular-nums'] },
  unit: { fontSize: 11, lineHeight: 16, fontWeight: '400' },
});
