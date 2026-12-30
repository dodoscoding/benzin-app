import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentRef,
} from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, useWindowDimensions, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { ReadRoute } from '../fuel/historySource';
import { selected as ticked } from '../haptics';
import { t, type Text } from '../i18n';
import { nameOf } from '../places/names';
import { placeIcon } from '../places/placeIcon';
import type { SavedPlace } from '../places/visits';
import { openMap } from '../popup/links';
import { hereNotFound, onlyInCyprus } from '../popup/results';
import {
  AheadCard,
  DraftSheet,
  POLICE,
  PoliceButton,
  reportIcon,
  ReportSheet,
  ReportsQuestion,
} from '../reports/ReportCards';
import { inCyprus } from '../reports/reports';
import {
  answerReports,
  canReport,
  driven,
  onWatched,
  propose,
  refreshReports,
  reportName,
  reportsAnswer,
  settle,
  takeBack,
  vote,
  watched,
} from '../reports/watch';
import { useColors, useDark } from '../screens/colors';
import type { Region } from '../screens/keepRegion';
import { Icon } from '../screens/MainScreen';
import { placeName } from '../screens/places';
import { Pin, PIN_HEIGHT, pressed, Txt } from '../screens/tripParts';
import type { Drive } from '../screens/trips';
import { requestNotifications } from '../stations/notifications';
import { currentPlace, exactPlace } from '../tracking/tracker';
import { distanceKm, type Position } from '../tracking/trip';
import {
  aroundSpot,
  directionsUrl,
  distanceText,
  googleMapUrl,
  inView,
  isCovered,
  nearestSpots,
  pinsFor,
  reach,
  shortName,
  zoomFor,
} from './driverMap';
import {
  cameraFor,
  carUnder,
  flatCamera,
  follow,
  glide,
  glideMs,
  kmh,
  notFollowing,
  type Camera,
} from './driving';
import { LAYERS, savedLayersOff, switchLayer } from './layers';
import { SearchSpots } from './SearchSpots';
import { listedSpots, ownSpots, parkedAt, type Spot, type SpotKind } from './spots';

/** The whole island, until something better is known. */
const ISLAND: Region = {
  latitude: 35.0,
  longitude: 33.3,
  latitudeDelta: 2.6,
  longitudeDelta: 2.2,
};
/** The buttons and the clock over the top of the map. */
const TOP = 130;
const CARD = 150;
const GAP = 10;
const SIDE = 16;
const MOST_CARDS = 12;
/** A car on its way shouldn't sort the lists again for every metre. */
const MOVED_KM = 0.1;
/** How high the flat map looks from, before and after a drive. */
const FLAT_M = 6000;
/** Of the driving view's frames, every other one: 30 a second. */
const EVERY_FRAME = 2;
/** The marks of a moving map don't have to be chosen for every frame. */
const MARKS_MS = 2000;
/** How often the arrow is laid over the car again. It hardly moves on the screen. */
const ARROW_MS = 1000;
/** Done before the next position comes, as the arrow waits for the tilted map. */
const OPENING_MS = 800;
const ARROW = 104;
/** A car's position is old after this. */
const FRESH_MS = 10_000;
/** The map also hears a tap on a mark. */
const SAME_TAP_MS = 400;
/** Apple's name and a gap, so that its “Legal” stands beside it and not on it. */
const NAME_WIDTH = 62;

/** Apple's own marks, without those that this map has itself. */
const APPLE_MARKS = [
  'airport',
  'atm',
  'bank',
  'beach',
  'cafe',
  'castle',
  'foodMarket',
  'hospital',
  'hotel',
  'marina',
  'museum',
  'park',
  'pharmacy',
  'police',
  'restaurant',
  'school',
  'stadium',
  'store',
  'university',
] as const;

const KIND_NAMES: Record<SpotKind, Text> = {
  station: 'Benzinlik',
  repair: 'Tamirci ve lastikçi',
  parking: 'Otopark',
  own: 'Kayıtlı yer',
  car: 'Arabam',
};

/** With white on them, the same in both themes. The stations stand out, as they are what the map is for. */
const KIND_COLORS: Record<SpotKind, string> = {
  station: '#1670e0',
  repair: '#b8621b',
  parking: '#5b6b80',
  own: '#6a55c8',
  car: '#121a24',
};
const ON_COLOR = '#ffffff';

const iconOf = ({ kind, place }: Spot) => {
  if (kind === 'own') return placeIcon(place?.kind ?? 'other', place?.icon);
  return (
    {
      station: 'pump',
      repair: 'wrench',
      parking: 'parking',
      car: 'car',
    } as const
  )[kind];
};
const titleOf = (spot: Spot) => spot.name || t(KIND_NAMES[spot.kind]);

/** A small round mark, or a large pin for the one the driver looks at. */
function SpotMark({ spot, chosen }: { spot: Spot; chosen: boolean }) {
  const color = KIND_COLORS[spot.kind];
  if (chosen) return <Pin symbol={iconOf(spot)} color={color} on={ON_COLOR} />;
  const small = spot.kind === 'repair' || spot.kind === 'parking';
  return (
    <View style={[s.mark, small && s.smallMark, { backgroundColor: color }]}>
      <Icon name={iconOf(spot)} color={ON_COLOR} size={small ? 13 : 17} weight={2.3} />
    </View>
  );
}

/** The driver's own car, over the middle of the road ahead. The map turns under it. */
function CarArrow({ x, y }: { x: number; y: number }) {
  return (
    <View
      pointerEvents="none"
      style={[s.arrow, { left: x - ARROW / 2, top: y - ARROW / 2 }]}
      accessible={false}
    >
      <View style={s.arrowDisc}>
        <Svg width={26} height={26} viewBox="0 0 24 24">
          <Path d="M12 2.5 20 21l-8-4.2L4 21Z" fill={ON_COLOR} />
        </Svg>
      </View>
    </View>
  );
}

/** The map runs out under the cards, so that no road or name is cut off between them. */
function Fade({ height }: { height: number }) {
  const c = useColors();
  return (
    // Drawn anew for each panel, as the gradient keeps the height it was first drawn with.
    <Svg key={height} pointerEvents="none" style={s.fade} width="100%" height={height}>
      <Defs>
        <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={c.bg} stopOpacity={0} />
          <Stop offset="0.36" stopColor={c.bg} stopOpacity={1} />
          <Stop offset="1" stopColor={c.bg} stopOpacity={1} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#fade)" />
    </Svg>
  );
}

/** Everything a driver looks for around them, on a map as large as the screen. */
export function DriverMap({
  trips,
  readRoute,
  places,
  rangeKm,
  onFill,
  back,
}: {
  trips: readonly Drive[];
  readRoute?: ReadRoute;
  places: readonly SavedPlace[];
  /** Unknown until a fuel level is. */
  rangeKm?: number;
  onFill: () => void;
  back: () => void;
}) {
  const c = useColors();
  const dark = useDark();
  const { width, height } = useWindowDimensions();
  const map = useRef<MapView>(null);
  const row = useRef<ComponentRef<typeof ScrollView>>(null);
  const markTapped = useRef(0);
  const [panel, setPanel] = useState(230);
  const [off, setOff] = useState(savedLayersOff);
  const [view, setView] = useState<'cards' | 'layers' | 'search'>('cards');
  /** The one whose details are open. */
  const [opened, open] = useState<Spot>();
  /** The station whose card is at the front. */
  const [front, setFront] = useState<string>();
  const [me, setMe] = useState<Position | null>();

  const { reports, draft, question, ahead } = useSyncExternalStore(onWatched, watched);
  const [answer, setAnswer] = useState(reportsAnswer);
  /** The driver tapped something that needs the answer. */
  const [asking, setAsking] = useState(false);
  const [reportId, openReport] = useState<string>();
  const [now, setNow] = useState(Date.now);
  const [following, setFollowing] = useState(notFollowing);
  const [motion, setMotion] = useState<Position & { speed: number }>();
  const latest = useRef<{ at: Position; time: number; heading: number }>(undefined);
  const gliding = useRef<{
    from: Camera;
    to: Camera;
    now?: Camera;
    since: number;
    ms: number;
    /** Until it is known where the map is. */
    waits?: boolean;
  }>(undefined);
  const marksAt = useRef(0);
  const driving = following.on && !!motion;
  const [arrow, setArrow] = useState<{ x: number; y: number }>();
  const police = answer === 'yes' && canReport();
  const report = reports.find(({ id }) => id === reportId);
  useEffect(() => {
    const read = () => {
      setNow(Date.now());
      void refreshReports();
    };
    read();
    const timer = setInterval(read, 30_000);
    return () => clearInterval(timer);
  }, [answer]);

  const spots = useMemo(() => {
    const parked = parkedAt(trips, readRoute);
    const car: Spot[] = parked ? [{ id: 'car', kind: 'car', name: '', ...parked }] : [];
    return { ...listedSpots(), own: ownSpots(places, nameOf), car };
  }, [trips, readRoute, places]);
  const all = useMemo(() => Object.values(spots).flat(), [spots]);
  const shown = useMemo(
    // On the way only what a driver would stop for.
    () => all.filter(({ kind }) => !off.includes(kind) && (!driving || kind === 'station')),
    [all, off, driving],
  );

  const [first] = useState<Region>(() => {
    const known = spots.car[0] ?? spots.own.find(({ place }) => place?.kind === 'home');
    return known ? aroundSpot(known, { width, height, bottom: 230 }, 0.06) : ISLAND;
  });
  const [region, setRegion] = useState(first);

  const here = useMemo(() => (me && isCovered(me, spots.station) ? me : null), [me, spots]);
  const from = here ?? region;
  const { latitude, longitude } = from;
  const nearest = useMemo(
    () => nearestSpots(spots.station, { latitude, longitude }, MOST_CARDS),
    [spots, latitude, longitude],
  );
  const at = Math.max(
    0,
    nearest.findIndex(({ spot }) => spot.id === front),
  );
  const cards = off.includes('station') ? [] : nearest;
  const chosen = opened ?? cards[driving ? 0 : at]?.spot;
  const pins = useMemo(
    () => pinsFor(shown, region, { width, height }, chosen),
    [shown, region, width, height, chosen],
  );

  const go = useCallback(
    (to: Position, delta?: number) =>
      map.current?.animateToRegion(aroundSpot(to, { width, height, bottom: panel }, delta), 450),
    [width, height, panel],
  );
  const goHere = useCallback(
    (to: Position) => go(to, zoomFor(nearestSpots(spots.station, to, 1)[0]?.km)),
    [go, spots],
  );
  // A map that isn't there yet forgets where it is told to go, and the position can come before it.
  const [ready, setReady] = useState(false);
  const wentHere = useRef(false);
  useEffect(() => {
    if (!ready || !here || wentHere.current) return;
    wentHere.current = true;
    goHere(here);
  }, [ready, here, goHere]);
  useEffect(() => {
    let left = false;
    currentPlace()
      .catch((error: unknown) => {
        console.warn('Position not found', error);
        return null;
      })
      .then((found) => {
        if (!left) setMe(found);
      });
    return () => {
      left = true;
    };
  }, []);
  // Another list of cards, such as further along the road, keeps the same one at the front.
  const listed = cards.map(({ spot }) => spot.id).join();
  useEffect(() => {
    row.current?.scrollTo({ x: at * (CARD + GAP), animated: false });
    // Only for another list, as the finger moves the cards otherwise.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [listed, view, opened]);

  async function locate() {
    if (here) return goHere(here);
    const found = await currentPlace().catch(() => null);
    setMe(found);
    if (!found) hereNotFound();
    else if (isCovered(found, spots.station)) goHere(found);
    else map.current?.animateToRegion(ISLAND, 450);
  }
  function look(spot: Spot) {
    setView('cards');
    open(spot);
    if (!inView(spot, region, { height, top: TOP, bottom: panel })) go(spot);
  }
  function swiped(x: number) {
    const to = nearest[Math.min(nearest.length - 1, Math.max(0, Math.round(x / (CARD + GAP))))];
    if (!to || to.spot.id === nearest[at].spot.id) return;
    ticked();
    setFront(to.spot.id);
    if (!inView(to.spot, region, { height, top: TOP, bottom: panel }))
      go(to.spot, region.latitudeDelta);
  }

  const round = (p: { pressed: boolean }) => [
    s.round,
    { backgroundColor: c.panel + 'eb' },
    pressed(p),
  ];
  function answerQuestion(wanted: boolean) {
    setAsking(false);
    answerReports(wanted);
    setAnswer(wanted ? 'yes' : 'no');
    // For the warnings on the way. Without them the marks are still on the map.
    if (wanted) requestNotifications().catch((e) => console.warn('Not asked', e));
  }
  async function mark() {
    ticked();
    openReport(undefined);
    open(undefined);
    setView('cards');
    if (answer !== 'yes') return setAsking(true);
    const { at: known, time } = latest.current ?? { time: 0 };
    const place =
      known && Date.now() - time < FRESH_MS ? known : await exactPlace().catch(() => null);
    if (!place) return hereNotFound();
    if (!inCyprus(place)) return onlyInCyprus();
    propose(place);
  }
  function moved(
    coordinate: Position & { speed: number; heading: number; accuracy: number },
    time: number,
  ) {
    const { latitude, longitude, speed, heading, accuracy } = coordinate;
    const place = { latitude, longitude };
    // iOS gives a negative direction where it knows none.
    const direction = heading >= 0 && speed > 1 ? heading : (latest.current?.heading ?? 0);
    latest.current = { at: place, time, heading: direction };
    driven({ id: '', time, ...place, speed, accuracy });
    if (me && distanceKm(me, place) > MOVED_KM) setMe(place);
    const next = follow(following, speed, time);
    if (next.on || following.on) setMotion({ ...place, speed });
    if (next !== following) {
      setFollowing(next);
      if (following.on && !next.on) flatten(place);
      if (next.on && !following.on) {
        open(undefined);
        openReport(undefined);
        setView('cards');
      }
    }
    if (!next.on) gliding.current = undefined;
    else {
      const to = cameraFor(place, direction, speed);
      const from = gliding.current;
      gliding.current = {
        // From above, the first time.
        from: from?.now ?? { ...flatCamera(place), altitude: FLAT_M },
        now: from?.now,
        to,
        since: time,
        ms: from ? glideMs(time - from.since) : OPENING_MS,
      };
      if (!from) void openFrom(gliding.current);
    }
  }
  /** Tilts the map from where it is, which it only tells a moment later. */
  async function openFrom(way: NonNullable<typeof gliding.current>) {
    way.waits = true;
    const seen = await map.current?.getCamera().catch(() => undefined);
    if (seen?.altitude) way.from = { ...way.from, ...seen, altitude: seen.altitude };
    way.since = Date.now();
    way.waits = false;
  }
  const flatten = (place: Position) =>
    map.current?.animateCamera({ ...flatCamera(place), altitude: FLAT_M }, { duration: 500 });
  useEffect(() => {
    if (!driving) return;
    let count = 0;
    let laid = 0;
    let frame = requestAnimationFrame(function step() {
      frame = requestAnimationFrame(step);
      const way = gliding.current;
      if (!way || way.waits || way.now === way.to || ++count % EVERY_FRAME) return;
      const progress = (Date.now() - way.since) / way.ms;
      way.now = progress >= 1 ? way.to : glide(way.from, way.to, progress);
      map.current?.setCamera(way.now);
      const car = carUnder(way.now);
      if (!car || Date.now() - laid < ARROW_MS) return;
      laid = Date.now();
      map.current
        ?.pointForCoordinate(car)
        .then(({ x, y }) =>
          setArrow((was) => (was && Math.hypot(was.x - x, was.y - y) < 3 ? was : { x, y })),
        )
        .catch((error: unknown) => console.warn('Car not found on the map', error));
    });
    return () => {
      cancelAnimationFrame(frame);
      setArrow(undefined);
    };
  }, [driving]);
  const answered = (id: typeof question, there: boolean) => {
    ticked();
    openReport(undefined);
    if (id) void vote(id, there);
  };

  const docked = driving && !draft && !question && !asking;
  const insets = { top: 0, right: 0, bottom: panel, left: 12 };
  const openedKm = opened && here ? distanceKm(here, opened) : null;
  const lasts = reach(openedKm, rangeKm);

  return (
    <View style={s.all}>
      <MapView
        ref={map}
        style={StyleSheet.absoluteFill}
        initialRegion={first}
        onMapReady={() => setReady(true)}
        onRegionChangeComplete={(seen) => {
          const time = Date.now();
          if (driving && time - marksAt.current < MARKS_MS) return;
          marksAt.current = time;
          setRegion(seen);
        }}
        onPress={() => {
          if (Date.now() - markTapped.current < SAME_TAP_MS) return;
          open(undefined);
          openReport(undefined);
          setView('cards');
        }}
        userInterfaceStyle={dark ? 'dark' : 'light'}
        // From close by, the other dark map has dark roads that hardly stand out from the ground.
        mapType={driving && dark ? 'mutedStandard' : 'standard'}
        // Never before the position was read: that needs the permission, and this would ask for it.
        showsUserLocation={!!me}
        onUserLocationChange={({ nativeEvent: { coordinate } }) => {
          if (coordinate) moved(coordinate, Date.now());
        }}
        pointsOfInterestFilter={[...APPLE_MARKS]}
        showsBuildings
        showsCompass={false}
        rotateEnabled={false}
        // Only the driving view tilts it.
        pitchEnabled={driving}
        paddingAdjustmentBehavior="never"
        appleLogoInsets={insets}
        // Its text stands lower than the name.
        legalLabelInsets={{
          ...insets,
          bottom: panel + 9,
          left: insets.left + NAME_WIDTH,
        }}
      >
        {pins.map((spot) => {
          const large = spot.id === chosen?.id;
          return (
            <Marker
              // A new key draws the mark again, as it doesn't follow changes.
              key={`${spot.id}:${large}:${dark}`}
              coordinate={{
                latitude: spot.latitude,
                longitude: spot.longitude,
              }}
              centerOffset={{ x: 0, y: large ? -PIN_HEIGHT / 2 : 0 }}
              zIndex={large ? 300 : spot.kind === 'car' ? 200 : 100}
              onPress={() => {
                markTapped.current = Date.now();
                ticked();
                look(spot);
              }}
            >
              <View accessible accessibilityRole="button" accessibilityLabel={titleOf(spot)}>
                <SpotMark spot={spot} chosen={large} />
              </View>
            </Marker>
          );
        })}
        {reports.map((one) => (
          <Marker
            key={`${one.id}:${one.kind}`}
            coordinate={{ latitude: one.latitude, longitude: one.longitude }}
            centerOffset={{ x: 0, y: -PIN_HEIGHT / 2 }}
            zIndex={400}
            onPress={() => {
              markTapped.current = Date.now();
              ticked();
              open(undefined);
              setView('cards');
              setNow(Date.now());
              openReport(one.id);
            }}
          >
            <View accessible accessibilityRole="button" accessibilityLabel={reportName(one.kind)}>
              <Pin symbol={reportIcon(one.kind)} color={POLICE} />
            </View>
          </Marker>
        ))}
      </MapView>

      {driving && arrow && <CarArrow {...arrow} />}

      {driving ? (
        ahead && (
          <View pointerEvents="none" style={s.ahead}>
            <AheadCard report={ahead} km={distanceKm(motion, ahead)} />
          </View>
        )
      ) : (
        <View pointerEvents="box-none" style={s.top}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Haritayı kapat')}
            onPress={back}
            style={round}
          >
            <Icon name="close" color={c.text} size={22} />
          </Pressable>
          <View pointerEvents="box-none" style={{ gap: 10 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Haritada göster')}
              accessibilityState={{ expanded: view === 'layers' }}
              onPress={() => {
                ticked();
                open(undefined);
                setView(view === 'layers' ? 'cards' : 'layers');
              }}
              style={round}
            >
              <Icon name="layers" color={view === 'layers' ? c.accent : c.text} size={23} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Bulunduğum yere git')}
              onPress={() => void locate()}
              style={round}
            >
              <Icon name="target" color={here ? c.accent : c.text} size={23} />
            </Pressable>
          </View>
        </View>
      )}

      <View
        pointerEvents="box-none"
        onLayout={(e) => setPanel(Math.round(e.nativeEvent.layout.height))}
        style={[s.bottom, docked && s.docked]}
      >
        {!driving && <Fade height={panel} />}
        {draft ? (
          <DraftSheet choose={(kind) => void settle(kind)} takeBack={takeBack} />
        ) : question ? (
          <ReportSheet
            passed
            report={question}
            now={now}
            km={null}
            vote={(there) => answered(question, there)}
          />
        ) : asking ? (
          <ReportsQuestion answer={answerQuestion} />
        ) : driving ? (
          <View style={[s.dash, { backgroundColor: c.panel }]}>
            <View style={s.drive}>
              <View accessible style={s.pace}>
                <Txt kind="heading" color={c.text} maxFontSizeMultiplier={1.2} style={s.speed}>
                  {kmh(motion.speed)}
                </Txt>
                <Txt color={c.muted} maxFontSizeMultiplier={1.2}>
                  {t('km/sa')}
                </Txt>
              </View>
              {here && nearest[0] && (
                <View
                  accessible
                  accessibilityLabel={`${distanceText(nearest[0].km)}, ${t('en yakın benzinlik')}`}
                  style={s.next}
                >
                  <View style={s.pump}>
                    <Icon name="pump" color={ON_COLOR} size={18} weight={2.1} />
                  </View>
                  <Txt kind="heading" color={c.text} maxFontSizeMultiplier={1.2} style={s.nextKm}>
                    {distanceText(nearest[0].km)}
                  </Txt>
                </View>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Sürüş görünümünü kapat')}
                hitSlop={8}
                onPress={() => {
                  gliding.current = undefined;
                  setFollowing({ on: false, closed: true });
                  flatten(motion);
                }}
                style={(p) => [s.leave, { backgroundColor: c.bg }, pressed(p)]}
              >
                <Icon name="close" color={c.text} size={20} />
              </Pressable>
            </View>
            {canReport() && <PoliceButton large onPress={() => void mark()} />}
          </View>
        ) : canReport() && answer === undefined && me && inCyprus(me) ? (
          <ReportsQuestion answer={answerQuestion} />
        ) : report ? (
          <ReportSheet
            report={report}
            now={now}
            km={here && distanceKm(here, report)}
            vote={(there) => answered(report, there)}
          />
        ) : view === 'layers' ? (
          <View style={[s.sheet, { backgroundColor: c.panel }]}>
            <Txt kind="heading" color={c.text} accessibilityRole="header">
              {t('Haritada göster')}
            </Txt>
            {LAYERS.map(({ kind, label }) => (
              <View key={kind} style={s.layer}>
                <Icon name={iconOf({ kind } as Spot)} color={c.muted} size={20} />
                <Txt color={c.text} style={s.flex}>
                  {t(label)}
                </Txt>
                <Switch
                  accessibilityLabel={t(label)}
                  value={!off.includes(kind)}
                  onValueChange={() => setOff(switchLayer(off, kind))}
                  trackColor={{ true: c.accent }}
                  style={s.switch}
                />
              </View>
            ))}
            {canReport() && (
              <View style={s.layer}>
                <Icon name="police" color={c.muted} size={20} />
                <Txt color={c.text} style={s.flex}>
                  {t('Çevirme ve hız kontrolü')}
                </Txt>
                <Switch
                  accessibilityLabel={t('Çevirme ve hız kontrolü')}
                  value={police}
                  // Switching it on says again what is sent.
                  onValueChange={(on) => {
                    if (!on) return answerQuestion(false);
                    setView('cards');
                    setAsking(true);
                  }}
                  trackColor={{ true: c.accent }}
                  style={s.switch}
                />
              </View>
            )}
            <Txt kind="small" color={c.muted}>
              {t('Tamirciler ve otoparklar haritayı yakınlaştırınca görünür.')}
            </Txt>
            <Pressable
              accessibilityRole="button"
              onPress={() => openMap(googleMapUrl(region))}
              style={(p) => [s.google, { backgroundColor: c.bg }, pressed(p)]}
            >
              <Icon name="map" color={c.text} size={18} />
              <Txt kind="button" color={c.text}>
                {t('Google Maps’te aç')}
              </Txt>
            </Pressable>
          </View>
        ) : opened ? (
          <View style={[s.sheet, { backgroundColor: c.panel }]}>
            <View style={s.heading}>
              <View style={s.flex}>
                <Txt kind="heading" color={c.text} accessibilityRole="header" numberOfLines={2}>
                  {titleOf(opened)}
                </Txt>
                <Txt kind="small" color={c.muted}>
                  {[
                    opened.kind === 'car'
                      ? t('Son park ettiğin yer')
                      : opened.name && opened.kind !== 'own' && t(KIND_NAMES[opened.kind]),
                    placeName(opened),
                    openedKm !== null &&
                      t('kuş uçuşu {distance}', {
                        distance: distanceText(openedKm),
                      }),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Txt>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Kapat')}
                hitSlop={6}
                onPress={() => open(undefined)}
                style={(p) => [s.shut, { backgroundColor: c.bg }, pressed(p)]}
              >
                <Icon name="close" color={c.text} size={18} />
              </Pressable>
            </View>
            {lasts && (
              <Txt color={lasts === 'enough' ? c.text : lasts === 'close' ? c.amber : c.red}>
                {t(
                  lasts === 'enough'
                    ? 'Yakıtın buraya yeter.'
                    : lasts === 'close'
                      ? 'Yakıtın buraya ucu ucuna yeter.'
                      : 'Yakıtın buraya yetmeyebilir.',
                )}
              </Txt>
            )}
            <View style={s.actions}>
              <Pressable
                accessibilityRole="button"
                accessibilityHint={t('Google Maps’i açar')}
                onPress={() => openMap(directionsUrl(opened))}
                style={(p) => [s.action, { backgroundColor: c.accent }, pressed(p)]}
              >
                <Icon name="navigate" color={c.onAccent} size={18} />
                <Txt kind="button" color={c.onAccent}>
                  {t('Yol tarifi')}
                </Txt>
              </Pressable>
              {opened.kind === 'station' && (
                <Pressable
                  accessibilityRole="button"
                  onPress={onFill}
                  style={(p) => [s.action, { backgroundColor: c.bg }, pressed(p)]}
                >
                  <Icon name="pump" color={c.text} size={18} />
                  <Txt kind="button" color={c.text}>
                    {t('Yakıt ekle')}
                  </Txt>
                </Pressable>
              )}
            </View>
          </View>
        ) : (
          <>
            {me !== undefined && !here && cards.length > 0 && (
              <View style={[s.note, { backgroundColor: c.panel + 'eb' }]}>
                <Txt kind="small" color={c.text}>
                  {t(
                    me
                      ? 'Bu liste şimdilik yalnız Kıbrıs’ı kapsıyor.'
                      : 'Konumun bilinmiyor. Haritanın ortasına yakın benzinlikler:',
                  )}
                </Txt>
              </View>
            )}
            {cards.length > 0 && (
              <ScrollView
                ref={row}
                horizontal
                showsHorizontalScrollIndicator={false}
                decelerationRate="fast"
                snapToInterval={CARD + GAP}
                onMomentumScrollEnd={(e) => swiped(e.nativeEvent.contentOffset.x)}
                style={s.row}
                contentContainerStyle={{
                  gap: GAP,
                  paddingLeft: SIDE,
                  // So that the last one can come to the front too.
                  paddingRight: Math.max(SIDE, width - SIDE - CARD),
                }}
              >
                {cards.map(({ spot, km }, i) => {
                  const on = i === at;
                  const town = placeName(spot);
                  return (
                    <Pressable
                      key={spot.id}
                      accessibilityRole="button"
                      accessibilityLabel={[titleOf(spot), town, here && distanceText(km)]
                        .filter(Boolean)
                        .join(', ')}
                      onPress={() => {
                        ticked();
                        setFront(spot.id);
                        look(spot);
                      }}
                      style={(p) => [
                        s.card,
                        { backgroundColor: on ? KIND_COLORS.station : c.panel },
                        pressed(p),
                      ]}
                    >
                      <Txt
                        kind="heading"
                        color={on ? ON_COLOR : c.text}
                        numberOfLines={1}
                        maxFontSizeMultiplier={1.2}
                        style={here ? s.distance : s.whole}
                      >
                        {here ? distanceText(km) : (town ?? titleOf(spot))}
                      </Txt>
                      <Txt
                        color={on ? ON_COLOR : c.muted}
                        numberOfLines={1}
                        maxFontSizeMultiplier={1.2}
                        style={s.cardName}
                      >
                        {shortName(spot.name) || (here && town) || t('Benzinlik')}
                      </Txt>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
            <View style={s.last}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Benzinlik, tamirci veya yer ara')}
                onPress={() => setView('search')}
                style={(p) => [s.search, { backgroundColor: c.panel }, pressed(p)]}
              >
                <Icon name="search" color={c.text} size={22} />
                <Txt color={c.muted} numberOfLines={1} maxFontSizeMultiplier={1.3} style={s.flex}>
                  {canReport() ? t('Ara') : t('Benzinlik, tamirci veya yer ara')}
                </Txt>
              </Pressable>
              {canReport() && <PoliceButton onPress={() => void mark()} />}
            </View>
          </>
        )}
      </View>
      {view === 'search' && (
        <SearchSpots
          spots={all}
          at={{ latitude, longitude }}
          measured={!!here}
          titleOf={titleOf}
          iconOf={iconOf}
          onPick={(spot) => {
            ticked();
            look(spot);
          }}
          close={() => setView('cards')}
        />
      )}
    </View>
  );
}

const s = StyleSheet.create({
  all: { flex: 1 },
  flex: { flex: 1 },
  top: {
    position: 'absolute',
    top: 60,
    left: SIDE,
    right: SIDE,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  round: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: ON_COLOR,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallMark: { width: 25, height: 25, borderRadius: 12.5, borderWidth: 1.5 },
  arrow: {
    position: 'absolute',
    width: ARROW,
    height: ARROW,
    borderRadius: ARROW / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: KIND_COLORS.station + '40',
  },
  arrowDisc: {
    width: 50,
    height: 50,
    borderRadius: 25,
    borderWidth: 4,
    borderColor: ON_COLOR,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: KIND_COLORS.station,
    shadowColor: '#000',
    shadowOpacity: 0.3,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  ahead: { position: 'absolute', top: 60, left: SIDE, right: SIDE },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    gap: 12,
    paddingBottom: 36,
  },
  // From the edge of the screen, as a full height would leave out the space below the buttons.
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  docked: { paddingBottom: 0 },
  row: { flexGrow: 0 },
  card: {
    width: CARD,
    minHeight: 80,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 13,
    justifyContent: 'space-between',
  },
  cardName: { fontSize: 15, lineHeight: 20 },
  whole: { flexShrink: 0 },
  distance: {
    flexShrink: 0,
    fontSize: 25,
    lineHeight: 30,
    fontVariant: ['tabular-nums'],
  },
  // Down to the edge of the screen, so that nothing of the map looks out from under it.
  dash: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 38,
    gap: 12,
  },
  drive: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  pace: { flex: 1, flexDirection: 'row', alignItems: 'baseline', gap: 6 },
  speed: { fontSize: 50, lineHeight: 58, fontVariant: ['tabular-nums'] },
  next: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  pump: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: KIND_COLORS.station,
  },
  nextKm: { fontSize: 22, lineHeight: 28, fontVariant: ['tabular-nums'] },
  leave: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  last: { flexDirection: 'row', gap: 10, marginHorizontal: SIDE },
  search: {
    flex: 1,
    minHeight: 52,
    borderRadius: 26,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  note: {
    marginHorizontal: SIDE,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  sheet: { marginHorizontal: SIDE, borderRadius: 26, padding: 18, gap: 12 },
  heading: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  shut: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // It asks for the top by itself.
  switch: { alignSelf: 'center' },
  layer: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 40 },
  google: {
    minHeight: 48,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actions: { flexDirection: 'row', gap: 10 },
  action: {
    flex: 1,
    minHeight: 48,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
