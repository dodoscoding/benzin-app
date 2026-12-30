import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, useWindowDimensions, View } from 'react-native';
import MapView, { Circle, Marker } from 'react-native-maps';
import { useKeepAwake } from 'expo-keep-awake';
import { StatusBar } from 'expo-status-bar';
import type { ReadRoute } from '../fuel/historySource';
import { selected as ticked } from '../haptics';
import { t, type Text } from '../i18n';
import { nameOf } from '../places/names';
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
import { dark as darkColors, DarkOnly, useColors, useDark } from '../screens/colors';
import { Icon } from '../screens/MainScreen';
import { placeName } from '../screens/places';
import { Pin, PIN_HEIGHT, pressed, Txt } from '../screens/tripParts';
import type { Drive } from '../screens/trips';
import { requestNotifications } from '../stations/notifications';
import { currentPlace, exactPlace } from '../tracking/tracker';
import { distanceKm, type Position } from '../tracking/trip';
import {
  directionsUrl,
  distanceText,
  googleMapUrl,
  isCovered,
  nearestSpots,
  pinsFor,
  reach,
  rings,
  shortName,
} from './around';
import {
  cameraFor,
  carUnder,
  flatCamera,
  flight,
  follow,
  glide,
  glideMs,
  notFollowing,
  type Camera,
} from './driving';
import { CAR_MARKS, chooseCarMark, savedCarMark } from './carMark';
import { DrivenCar, MapCar, type CarLook } from './MapCar';
import { LAYERS, savedLayersOff, switchLayer } from './layers';
import {
  Dial,
  iconOf,
  KIND_COLORS,
  markOffset,
  NIGHT,
  Night,
  Veil,
  ON_COLOR,
  SpotMark,
} from './Marks';
import { SearchSpots } from './SearchSpots';
import { listedSpots, ownSpots, parkedAt, type Spot, type SpotKind } from './spots';
import {
  cameraOver,
  inView,
  onScreen,
  placeFrom,
  shownBy,
  towards,
  type Free,
  type Place,
} from './tilted';

/** The whole island, until something better is known. */
const ISLAND = { latitude: 35.0, longitude: 33.3 };
const ISLAND_SHOWN = 4;
/** Closer than this there is room for the distances beside the stations. */
const LABELS_BELOW = 0.06;
/** The buttons and the clock over the top of the map. */
const TOP = 120;
const CLOCK = 62;
/** What the car takes under its place. */
const CAR_BELOW = 46;
/** The buttons above the panel, at the right. */
const BUTTONS = { width: 92, height: 222 };
/** How high the pin of the chosen station is. */
const PIN_ABOVE = 78;
/** Without room for these they would cover the ones at the top. */
const TWO_BUTTONS = 108;
/** Of the texts in a panel, which would cover the whole map otherwise. */
const LARGEST = 1.6;
const SIDE = 16;
const MOST_CARDS = 12;
/** The driver's car on the map moves after so many metres. */
const CAR_MOVED_KM = 0.01;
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
/** How long the map takes to another place. */
const FLY_MS = 700;
/** Until a new panel has told its height. */
const PANEL_MS = 120;
/** A car's position is old after this. */
const FRESH_MS = 10_000;
/** A car that stands may send no more positions. */
const STILL_MS = 5000;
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

const titleOf = (spot: Spot) => spot.name || t(KIND_NAMES[spot.kind]);

/** What a card has room for: the name, or the town of a station that nobody named. */
const cardName = (spot: Spot) => shortName(spot.name) || placeName(spot) || titleOf(spot);
const LASTS = {
  enough: 'Yakıtın buraya yeter.',
  close: 'Yakıtın buraya ucu ucuna yeter.',
  short: 'Yakıtın buraya yetmeyebilir.',
} as const;
/** The same beside a distance. */
const LASTS_SHORT = {
  enough: 'yakıtın yeter',
  close: 'yakıtın ucu ucuna yeter',
  short: 'yakıtın yetmeyebilir',
} as const;

/** Nobody touches the phone on the way, and its screen would go dark. */
function StayLit() {
  useKeepAwake();
  return null;
}

/** Everything a driver looks for around them, on a map as large as the screen. */
export function DriverMap({
  trips,
  readRoute,
  places,
  rangeKm,
  look: car,
  onFill,
  back,
}: {
  trips: readonly Drive[];
  readRoute?: ReadRoute;
  places: readonly SavedPlace[];
  /** Unknown until a fuel level is. */
  rangeKm?: number;
  /** The driver's car. */
  look: Omit<CarLook, 'mark'>;
  onFill: () => void;
  back: () => void;
}) {
  const themed = useColors();
  const darkTheme = useDark();
  const { width, height } = useWindowDimensions();
  const map = useRef<MapView>(null);
  const markTapped = useRef(0);
  /** Its height, and the spot that it was measured for. */
  const [{ panel, of }, setPanel] = useState<{ panel: number; of?: string }>({ panel: 260 });
  const [off, setOff] = useState(savedLayersOff);
  const [carMark, setCarMark] = useState(savedCarMark);
  const look = { ...car, mark: carMark };
  const [view, setView] = useState<'cards' | 'layers' | 'search'>('cards');
  /** The one whose details are open. */
  const [opened, open] = useState<Spot>();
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
  /** Where the driving view was left, until the map is back. */
  const leftAt = useRef<Position>(undefined);
  const driving = following.on && !!motion;
  /** The map is always dark, and the driving view follows the theme. */
  const night = !driving;
  /** Whether the driving view was open since the map was. */
  const [changed, setChanged] = useState(false);
  if (driving && !changed) setChanged(true);
  const dark = night || darkTheme;
  const c = night ? darkColors : themed;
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

  /** Where the car is while a trip is under way. */
  const [onTheWay, setOnTheWay] = useState<Position>();
  const underWay = trips.some(({ id }) => id === null);
  const spots = useMemo(() => {
    const at = underWay ? onTheWay : parkedAt(trips, readRoute);
    const car: Spot[] = at
      ? [{ id: 'car', kind: 'car', name: '', latitude: at.latitude, longitude: at.longitude }]
      : [];
    return { ...listedSpots(), own: ownSpots(places, nameOf), car };
  }, [trips, readRoute, places, underWay, onTheWay]);
  const all = useMemo(() => Object.values(spots).flat(), [spots]);
  const shown = useMemo(
    // On the way only what a driver would stop for.
    () => all.filter(({ kind }) => !off.includes(kind) && (!driving || kind === 'station')),
    [all, off, driving],
  );

  const free: Free = useMemo(
    () => ({ width, height, top: TOP, bottom: panel }),
    [width, height, panel],
  );
  const [first] = useState<Camera>(() => {
    const known = spots.car[0] ?? spots.own.find(({ place }) => place?.kind === 'home');
    if (!known) return cameraOver(ISLAND, free, ISLAND_SHOWN);
    const [near] = nearestSpots(spots.station, known, 1);
    return near ? towards(known, near.spot, free) : cameraOver(known, free);
  });
  /** What the map shows. */
  const [seen, setSeen] = useState<Camera & { place: Place }>(() => ({
    ...first,
    place: onScreen(first, free),
  }));

  const here = useMemo(() => (me && isCovered(me, spots.station) ? me : null), [me, spots]);
  /** On the way the circles go with the car, which is drawn again more often. */
  const around = (here && underWay && onTheWay) || here;
  const from = here ?? seen.center;
  const { latitude, longitude } = from;
  const nearest = useMemo(
    () => nearestSpots(spots.station, { latitude, longitude }, MOST_CARDS),
    [spots, latitude, longitude],
  );
  const cards = off.includes('station') ? [] : nearest;
  const chosen = opened ?? cards[0]?.spot;
  const far = shownBy(seen) >= LABELS_BELOW;
  const pinned = useMemo(() => {
    // From far away the nearest station stands on the car, and would hide it.
    if (far && !opened && !driving) return undefined;
    // Its pin would stand under the clock.
    const point = driving && chosen ? seen.place(chosen) : undefined;
    return point === undefined || (point && point.y > CLOCK + PIN_ABOVE) ? chosen : undefined;
  }, [chosen, driving, seen, far, opened]);
  const labelled = !!here && !driving && !far;
  const pins = useMemo(
    () =>
      pinsFor(shown, seen, free, pinned, {
        labelled,
        night,
        hidden: ({ x, y }) =>
          driving
            ? y < CLOCK
            : y < TOP || (x > width - BUTTONS.width && y > height - panel - BUTTONS.height),
      }),
    [shown, seen, free, pinned, labelled, night, driving, width, height, panel],
  );

  /** Counts the moves, so that a new one or a finger ends the one before. */
  const moves = useRef(0);
  const stay = () => {
    moves.current++;
  };
  useEffect(() => stay, []);
  /** Frame by frame, as Apple's own move stops short when it comes from far away. */
  const fly = useCallback(async (to: Camera) => {
    const mine = ++moves.current;
    const now = await map.current?.getCamera().catch(() => undefined);
    if (mine !== moves.current) return;
    if (!now?.altitude) return map.current?.setCamera(to);
    const from = { ...now, altitude: now.altitude };
    const since = Date.now();
    let count = 0;
    requestAnimationFrame(function step() {
      if (mine !== moves.current) return;
      const progress = (Date.now() - since) / FLY_MS;
      if (progress >= 1 || ++count % EVERY_FRAME === 0)
        map.current?.setCamera(flight(from, to, progress));
      if (progress < 1) requestAnimationFrame(step);
    });
  }, []);
  const go = useCallback(
    (to: Position, shown?: number) => void fly(cameraOver(to, free, shown)),
    [fly, free],
  );
  /** The driver with the station they would go to, seen as while driving. */
  const goHere = useCallback(
    (to: Position, spot: Position | undefined = nearestSpots(spots.station, to, 1)[0]?.spot) => {
      if (!spot) return go(to);
      void fly(towards(to, spot, free));
    },
    [fly, go, spots, free],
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
  async function locate() {
    // Back to the nearest one, too.
    open(undefined);
    if (here) return goHere(here);
    const found = await currentPlace().catch(() => null);
    setMe(found);
    if (!found) hereNotFound();
    else if (isCovered(found, spots.station)) goHere(found);
    else go(ISLAND, ISLAND_SHOWN);
  }
  /** Moves the map only where the spot or the car can't be seen. */
  const uncover = useCallback(
    (spot: Spot) => {
      const car = here && seen.place(here);
      const top = height - panel;
      const covered = !!car && car.y > top - CAR_BELOW && car.y < height;
      if (!covered && inView(spot, seen.place, free)) return;
      if (here) goHere(here, spot);
      else go(spot, shownBy(seen));
    },
    [here, seen, free, height, panel, goHere, go],
  );
  /** Until its panel has told its height, as that can cover the car. */
  const toShow = useRef<Spot>(undefined);
  useEffect(() => {
    const spot = toShow.current;
    if (driving || !spot || of !== spot.id) return;
    toShow.current = undefined;
    if (opened === spot) uncover(spot);
  }, [opened, driving, of, uncover]);
  function show(spot: Spot) {
    setView('cards');
    open(spot);
    // Its panel is there already, and won't tell its height again.
    if (opened?.id === spot.id && of === spot.id) uncover(spot);
    else toShow.current = spot;
  }
  const round = (p: { pressed: boolean }) => [s.round, { backgroundColor: c.panel }, pressed(p)];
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
    if (underWay && (!onTheWay || distanceKm(onTheWay, place) > CAR_MOVED_KM)) setOnTheWay(place);
    const next = follow(following, speed, time);
    if (next.on || following.on) setMotion({ ...place, speed });
    if (next !== following) {
      setFollowing(next);
      if (following.on && !next.on) {
        leftAt.current = place;
        setMe(place);
      }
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
      stay();
      if (!from) void openFrom(gliding.current);
    }
  }
  // Without positions the dial would keep the last speed, and the view would never close.
  useEffect(() => {
    if (!driving) return;
    const timer = setInterval(() => {
      const last = latest.current;
      const time = Date.now();
      if (!last || time - last.time < STILL_MS) return;
      setMotion((was) => (was?.speed ? { ...was, speed: 0 } : was));
      const next = follow(following, 0, time);
      if (next === following) return;
      setFollowing(next);
      if (next.on) return;
      gliding.current = undefined;
      leftAt.current = last.at;
      setMe(last.at);
    }, 1000);
    return () => clearInterval(timer);
  }, [driving, following]);
  /** Tilts the map from where it is, which it only tells a moment later. */
  async function openFrom(way: NonNullable<typeof gliding.current>) {
    way.waits = true;
    const seen = await map.current?.getCamera().catch(() => undefined);
    if (seen?.altitude) way.from = { ...way.from, ...seen, altitude: seen.altitude };
    way.since = Date.now();
    way.waits = false;
  }
  /** Where the map is, and where on the screen it draws what. */
  async function readMap() {
    const points = [0.1, 0.9].flatMap((x) =>
      [0.25, 0.9].map((y) => ({ x: width * x, y: height * y })),
    );
    try {
      const view = map.current;
      if (!view) return;
      const [{ altitude, ...camera }, ...places] = await Promise.all([
        view.getCamera(),
        ...points.map((point) => view.coordinateForPoint(point)),
      ]);
      if (!altitude) return;
      const now = { ...camera, altitude };
      const place = placeFrom(points.map((point, i) => ({ point, at: places[i] })));
      setSeen({ ...now, place: place ?? onScreen(now, free) });
    } catch (error) {
      console.warn('Map not read', error);
    }
  }
  // Back from the driving view, once the other panel is as high as it will be.
  useEffect(() => {
    const place = leftAt.current;
    if (driving || !place) return;
    const timer = setTimeout(() => {
      leftAt.current = undefined;
      if (isCovered(place, spots.station)) goHere(place);
      else go(place);
    }, PANEL_MS);
    return () => clearTimeout(timer);
  }, [driving, spots, goHere, go]);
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

  const insets = { top: 0, right: 0, bottom: panel, left: 12 };
  const openedKm = opened && here ? distanceKm(here, opened) : null;
  const lasts = reach(openedKm, rangeKm);
  const best = cards[0];
  const frontLasts = here && best ? reach(best.km, rangeKm) : null;

  return (
    <DarkOnly.Provider value={night}>
      <View style={s.all}>
        <MapView
          ref={map}
          style={StyleSheet.absoluteFill}
          initialCamera={first}
          onMapReady={() => setReady(true)}
          onTouchStart={stay}
          onRegionChangeComplete={() => {
            const time = Date.now();
            if (driving && time - marksAt.current < MARKS_MS) return;
            marksAt.current = time;
            // The region of a tilted map says little about where things are on the screen.
            void readMap();
          }}
          onPress={() => {
            if (Date.now() - markTapped.current < SAME_TAP_MS) return;
            open(undefined);
            openReport(undefined);
            setView('cards');
          }}
          userInterfaceStyle={dark ? 'dark' : 'light'}
          // From close by, the other dark map has dark roads that hardly stand out from the ground.
          mapType={dark ? 'mutedStandard' : 'standard'}
          // Never before the position was read: that needs the permission, and this would ask for it.
          showsUserLocation={!!me}
          onUserLocationChange={({ nativeEvent: { coordinate } }) => {
            if (coordinate) moved(coordinate, Date.now());
          }}
          pointsOfInterestFilter={[...APPLE_MARKS]}
          showsBuildings
          showsCompass={false}
          rotateEnabled={false}
          paddingAdjustmentBehavior="never"
          appleLogoInsets={insets}
          // Its text stands lower than the name.
          legalLabelInsets={{
            ...insets,
            bottom: panel + 9,
            left: insets.left + NAME_WIDTH,
          }}
        >
          {night &&
            around &&
            rings(seen.altitude).map((radius, i) => (
              <Circle
                key={i}
                center={{ latitude: around.latitude, longitude: around.longitude }}
                radius={radius}
                strokeColor={NIGHT.ring}
                strokeWidth={1.5}
                fillColor={i ? 'transparent' : NIGHT.haze}
              />
            ))}
          {pins.map((spot) => {
            const large = spot.id === pinned?.id;
            const label =
              here && spot.kind !== 'car' && (large ? night : labelled && spot.kind === 'station')
                ? distanceText(distanceKm(here, spot))
                : undefined;
            // It is drawn over the map then.
            if (driving && spot.kind === 'car') return null;
            return (
              <Marker
                // A new key draws the mark again, as it doesn't follow changes.
                key={`${spot.id}:${large}:${dark}:${night}:${label}:${far}:${spot.kind === 'car' ? carMark : ''}`}
                coordinate={{
                  latitude: spot.latitude,
                  longitude: spot.longitude,
                }}
                centerOffset={markOffset(spot, large, night, label)}
                // The car's lights reach under the other marks.
                zIndex={spot.kind === 'car' ? 50 : large ? 300 : 100}
                onPress={() => {
                  markTapped.current = Date.now();
                  ticked();
                  show(spot);
                }}
              >
                <View
                  accessible
                  accessibilityRole="button"
                  accessibilityLabel={[titleOf(spot), label].filter(Boolean).join(', ')}
                >
                  <SpotMark
                    spot={spot}
                    chosen={large}
                    label={label}
                    look={look}
                    far={far}
                    night={night}
                  />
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

        {night && <Night width={width} height={height} />}
        {changed && !darkTheme && <Veil key={String(driving)} night={night} />}
        <StatusBar style={dark ? 'light' : 'dark'} />
        {driving && <StayLit />}
        {driving && arrow && <DrivenCar {...arrow} look={look} night={dark} />}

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
              accessibilityLabel={t('Benzinlik, tamirci veya yer ara')}
              onPress={() => setView('search')}
              style={round}
            >
              <Icon name="search" color={c.text} size={22} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Haritayı kapat')}
              onPress={back}
              style={round}
            >
              <Icon name="close" color={c.text} size={22} />
            </Pressable>
          </View>
        )}

        {!driving && panel < height - TOP - TWO_BUTTONS && (
          <View pointerEvents="box-none" style={[s.side, { bottom: panel + 14 }]}>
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
              <Icon name="layers" color={view === 'layers' ? c.accent : c.text} size={22} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('Bulunduğum yere git')}
              onPress={() => void locate()}
              style={round}
            >
              <Icon name="target" color={here ? c.accent : c.text} size={22} />
            </Pressable>
            {canReport() && <PoliceButton shape="round" onPress={() => void mark()} />}
          </View>
        )}

        <View
          // Another view for each spot, as one that keeps its height doesn't tell it again.
          key={opened?.id ?? ''}
          pointerEvents="box-none"
          onLayout={(e) =>
            setPanel({ panel: Math.round(e.nativeEvent.layout.height), of: opened?.id })
          }
          style={s.bottom}
        >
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
              <Dial speed={motion.speed} />
              <View style={s.beside}>
                <View style={s.line}>
                  {here && nearest[0] ? (
                    <View
                      accessible
                      accessibilityLabel={`${t('en yakın benzinlik')}, ${distanceText(distanceKm(motion, nearest[0].spot))}`}
                      style={[s.line, s.flex]}
                    >
                      <View style={s.badge}>
                        <Icon name="pump" color={ON_COLOR} size={20} weight={2.1} />
                      </View>
                      <View style={s.flex}>
                        <Txt
                          kind="heading"
                          color={c.text}
                          numberOfLines={1}
                          maxFontSizeMultiplier={1.1}
                          style={s.nextKm}
                        >
                          {distanceText(distanceKm(motion, nearest[0].spot))}
                        </Txt>
                        <Txt
                          kind="small"
                          color={c.muted}
                          numberOfLines={1}
                          maxFontSizeMultiplier={1.1}
                        >
                          {cardName(nearest[0].spot)}
                        </Txt>
                      </View>
                    </View>
                  ) : (
                    <View style={s.flex} />
                  )}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('Sürüş görünümünü kapat')}
                    hitSlop={8}
                    onPress={() => {
                      gliding.current = undefined;
                      setFollowing({ on: false, closed: true });
                      leftAt.current = motion;
                      setMe({ latitude: motion.latitude, longitude: motion.longitude });
                    }}
                    style={(p) => [s.leave, { backgroundColor: c.bg }, pressed(p)]}
                  >
                    <Icon name="close" color={c.text} size={20} />
                  </Pressable>
                </View>
                {canReport() && <PoliceButton shape="wide" onPress={() => void mark()} />}
              </View>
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
            <View style={[s.sheet, { backgroundColor: c.panel, maxHeight: height - TOP }]}>
              <View style={s.heading}>
                <Txt kind="heading" color={c.text} accessibilityRole="header" style={s.flex}>
                  {t('Haritada göster')}
                </Txt>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('Kapat')}
                  hitSlop={6}
                  onPress={() => setView('cards')}
                  style={(p) => [s.shut, { backgroundColor: c.bg }, pressed(p)]}
                >
                  <Icon name="close" color={c.text} size={18} />
                </Pressable>
              </View>
              <ScrollView alwaysBounceVertical={false} contentContainerStyle={s.rows}>
                <View accessibilityRole="radiogroup" style={s.cars}>
                  {CAR_MARKS.map(({ mark: one, label }) => (
                    <Pressable
                      key={one}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: one === carMark }}
                      accessibilityLabel={`${t('Arabam')}, ${t(label)}`}
                      onPress={() => {
                        ticked();
                        setCarMark(chooseCarMark(one));
                      }}
                      style={(p) => [
                        s.car,
                        { backgroundColor: c.bg, borderColor: one === carMark ? c.accent : c.bg },
                        pressed(p),
                      ]}
                    >
                      <View pointerEvents="none" style={s.preview}>
                        <MapCar look={{ ...car, mark: one }} size={0.62} night />
                      </View>
                      <Txt
                        kind="small"
                        color={one === carMark ? c.text : c.muted}
                        numberOfLines={1}
                        maxFontSizeMultiplier={1.1}
                      >
                        {t(label)}
                      </Txt>
                    </Pressable>
                  ))}
                </View>
                {LAYERS.map(({ kind, label }) => (
                  <View key={kind} style={s.layer}>
                    <Icon name={iconOf({ kind })} color={c.muted} size={20} />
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
                  onPress={() => openMap(googleMapUrl(seen))}
                  style={(p) => [s.google, { backgroundColor: c.bg }, pressed(p)]}
                >
                  <Icon name="map" color={c.text} size={18} />
                  <Txt kind="button" color={c.text} maxFontSizeMultiplier={LARGEST}>
                    {t('Google Maps’te aç')}
                  </Txt>
                </Pressable>
              </ScrollView>
            </View>
          ) : opened ? (
            <View style={[s.sheet, { backgroundColor: c.panel }]}>
              <View style={s.heading}>
                <View style={s.flex}>
                  <Txt
                    maxFontSizeMultiplier={LARGEST}
                    kind="heading"
                    color={c.text}
                    accessibilityRole="header"
                    numberOfLines={2}
                  >
                    {titleOf(opened)}
                  </Txt>
                  <Txt maxFontSizeMultiplier={LARGEST} kind="small" color={c.muted}>
                    {[
                      opened.kind === 'car'
                        ? !underWay && t('Son park ettiğin yer')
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
                <Txt
                  maxFontSizeMultiplier={LARGEST}
                  color={lasts === 'enough' ? c.text : lasts === 'close' ? c.amber : c.red}
                >
                  {t(LASTS[lasts])}
                </Txt>
              )}
              <View style={s.actions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityHint={t('Google Maps’i açar')}
                  onPress={() => openMap(directionsUrl(opened))}
                  style={(p) => [s.action, { backgroundColor: KIND_COLORS.station }, pressed(p)]}
                >
                  <Icon name="navigate" color={ON_COLOR} size={18} />
                  <Txt maxFontSizeMultiplier={LARGEST} kind="button" color={ON_COLOR}>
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
                    <Txt maxFontSizeMultiplier={LARGEST} kind="button" color={c.text}>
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
              {best && (
                <View style={s.bar}>
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => {
                      ticked();
                      show(best.spot);
                    }}
                    style={(p) => [s.line, s.flex, pressed(p)]}
                  >
                    <View style={[s.badge, s.lit]}>
                      <Icon name="pump" color={NIGHT.ink} size={24} weight={2.1} />
                    </View>
                    <View style={s.flex}>
                      <Txt
                        kind="heading"
                        color={c.text}
                        numberOfLines={1}
                        maxFontSizeMultiplier={1.2}
                        style={s.name}
                      >
                        {cardName(best.spot)}
                      </Txt>
                      <Txt
                        kind="small"
                        color={frontLasts === 'short' ? c.red : c.muted}
                        numberOfLines={1}
                        maxFontSizeMultiplier={1.2}
                      >
                        {here
                          ? [distanceText(best.km), frontLasts && t(LASTS_SHORT[frontLasts])]
                              .filter(Boolean)
                              .join(' · ')
                          : placeName(best.spot)}
                      </Txt>
                    </View>
                  </Pressable>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={t('Yol tarifi')}
                    accessibilityHint={t('Google Maps’i açar')}
                    onPress={() => openMap(directionsUrl(best.spot))}
                    style={(p) => [s.go, pressed(p)]}
                  >
                    <Icon name="navigate" color={ON_COLOR} size={25} />
                  </Pressable>
                </View>
              )}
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
              show(spot);
            }}
            close={() => setView('cards')}
          />
        )}
      </View>
    </DarkOnly.Provider>
  );
}

const s = StyleSheet.create({
  all: { flex: 1 },
  flex: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  top: {
    position: 'absolute',
    top: 60,
    left: SIDE,
    right: SIDE,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  side: { position: 'absolute', right: SIDE, gap: 10, alignItems: 'center' },
  round: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
  },
  ahead: { position: 'absolute', top: 60, left: SIDE, right: SIDE },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    gap: 12,
    paddingBottom: 12,
  },
  badge: {
    width: 40,
    height: 40,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: KIND_COLORS.station,
  },
  dash: {
    marginHorizontal: 10,
    borderRadius: 40,
    paddingLeft: 16,
    paddingRight: 18,
    paddingVertical: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  beside: { flex: 1, gap: 12 },
  nextKm: { fontSize: 21, lineHeight: 26, fontVariant: ['tabular-nums'] },
  leave: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  note: {
    marginHorizontal: SIDE,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  sheet: { marginHorizontal: 10, borderRadius: 36, padding: 18, gap: 14 },
  bar: {
    marginHorizontal: 14,
    minHeight: 82,
    borderRadius: 41,
    paddingLeft: 17,
    paddingRight: 11,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: NIGHT.bar,
    borderWidth: 1,
    borderColor: NIGHT.edge,
    shadowColor: '#1b8cff',
    shadowOpacity: 0.35,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 0 },
  },
  lit: { width: 46, height: 46, borderRadius: 23, backgroundColor: NIGHT.station },
  name: { fontSize: 19, lineHeight: 24 },
  go: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: KIND_COLORS.station,
  },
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
  rows: { gap: 14 },
  cars: { flexDirection: 'row', gap: 8 },
  car: { flex: 1, borderRadius: 20, borderWidth: 2, paddingBottom: 9, alignItems: 'center' },
  preview: {
    height: 88,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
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
