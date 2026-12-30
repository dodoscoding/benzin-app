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
  inView,
  isCovered,
  nearestSpots,
  pinsFor,
  reach,
  zoomFor,
} from './driverMap';
import {
  cameraFor,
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
const CARD = 146;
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

const iconOf = ({ kind, place }: Spot) => {
  if (kind === 'own') return placeIcon(place?.kind ?? 'other', place?.icon);
  return ({ station: 'pump', repair: 'wrench', parking: 'parking', car: 'car' } as const)[kind];
};
const titleOf = (spot: Spot) => spot.name || t(KIND_NAMES[spot.kind]);

/** A small round mark, or a large pin for the one the driver looks at. */
function SpotMark({ spot, chosen }: { spot: Spot; chosen: boolean }) {
  const c = useColors();
  if (chosen) return <Pin symbol={iconOf(spot)} color={c.accent} on={c.onAccent} />;
  const car = spot.kind === 'car';
  return (
    <View
      style={[
        s.mark,
        { backgroundColor: car ? c.accent : c.panel, borderColor: car ? c.onAccent : c.line },
      ]}
    >
      <Icon name={iconOf(spot)} color={car ? c.onAccent : c.text} size={16} />
    </View>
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
  const gliding = useRef<{ from: Camera; to: Camera; now?: Camera; since: number; ms: number }>(
    undefined,
  );
  const marksAt = useRef(0);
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
  const shown = useMemo(() => all.filter(({ kind }) => !off.includes(kind)), [all, off]);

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
  const chosen = opened ?? cards[at]?.spot;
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
        ms: glideMs(from ? time - from.since : 1000),
      };
    }
  }
  const flatten = (place: Position) =>
    map.current?.animateCamera({ ...flatCamera(place), altitude: FLAT_M }, { duration: 500 });
  const driving = following.on && !!motion;
  useEffect(() => {
    if (!driving) return;
    let count = 0;
    let frame = requestAnimationFrame(function step() {
      frame = requestAnimationFrame(step);
      const way = gliding.current;
      if (!way || way.now === way.to || ++count % EVERY_FRAME) return;
      const progress = (Date.now() - way.since) / way.ms;
      way.now = progress >= 1 ? way.to : glide(way.from, way.to, progress);
      map.current?.setCamera(way.now);
    });
    return () => cancelAnimationFrame(frame);
  }, [driving]);
  const answered = (id: typeof question, there: boolean) => {
    ticked();
    openReport(undefined);
    if (id) void vote(id, there);
  };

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
        legalLabelInsets={{ ...insets, bottom: panel + 9, left: insets.left + NAME_WIDTH }}
      >
        {pins.map((spot) => {
          const large = spot.id === chosen?.id;
          return (
            <Marker
              // A new key draws the mark again, as it doesn't follow changes.
              key={`${spot.id}:${large}:${dark}`}
              coordinate={{ latitude: spot.latitude, longitude: spot.longitude }}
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

      <View pointerEvents="box-none" style={s.top}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={driving ? t('Sürüş görünümünü kapat') : t('Haritayı kapat')}
          onPress={() => {
            if (!driving) return back();
            gliding.current = undefined;
            setFollowing({ on: false, closed: true });
            flatten(motion);
          }}
          style={round}
        >
          <Icon name="close" color={c.text} size={22} />
        </Pressable>
        {driving && ahead ? (
          <View style={s.flex}>
            <AheadCard report={ahead} km={distanceKm(motion, ahead)} />
          </View>
        ) : (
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
        )}
      </View>

      <View
        pointerEvents="box-none"
        onLayout={(e) => setPanel(Math.round(e.nativeEvent.layout.height))}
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
          <View style={[s.sheet, { backgroundColor: c.panel }]}>
            <View style={s.drive}>
              <View accessible style={s.flex}>
                <Txt kind="heading" color={c.text} maxFontSizeMultiplier={1.2} style={s.speed}>
                  {kmh(motion.speed)}
                </Txt>
                <Txt kind="small" color={c.muted}>
                  {t('km/sa')}
                </Txt>
              </View>
              {here && nearest[0] && (
                <View accessible style={s.flex}>
                  <Txt kind="heading" color={c.text} maxFontSizeMultiplier={1.2} style={s.distance}>
                    {distanceText(nearest[0].km)}
                  </Txt>
                  <Txt kind="small" color={c.muted} numberOfLines={1}>
                    {t('en yakın benzinlik')}
                  </Txt>
                </View>
              )}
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
                      t('kuş uçuşu {distance}', { distance: distanceText(openedKm) }),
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
                        { backgroundColor: on ? c.accent : c.panel },
                        pressed(p),
                      ]}
                    >
                      <Txt
                        kind="heading"
                        color={on ? c.onAccent : c.text}
                        numberOfLines={1}
                        maxFontSizeMultiplier={1.2}
                        style={here ? s.distance : s.whole}
                      >
                        {here ? distanceText(km) : (town ?? titleOf(spot))}
                      </Txt>
                      <Txt
                        kind="small"
                        color={on ? c.onAccent : c.muted}
                        numberOfLines={2}
                        maxFontSizeMultiplier={1.2}
                      >
                        {spot.name || (here && town) || t('Benzinlik')}
                      </Txt>
                    </Pressable>
                  );
                })}
              </ScrollView>
            )}
            <View style={s.last}>
              {canReport() && <PoliceButton onPress={() => void mark()} />}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Benzinlik, tamirci veya yer ara')}
                onPress={() => setView('search')}
                style={(p) => [
                  s.search,
                  !canReport() && s.flex,
                  { backgroundColor: c.panel },
                  pressed(p),
                ]}
              >
                <Icon name="search" color={c.text} size={22} />
                {!canReport() && <Txt color={c.muted}>{t('Benzinlik, tamirci veya yer ara')}</Txt>}
              </Pressable>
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
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, gap: 12, paddingBottom: 36 },
  row: { flexGrow: 0 },
  card: {
    width: CARD,
    height: 104,
    borderRadius: 26,
    padding: 16,
    justifyContent: 'space-between',
  },
  whole: { flexShrink: 0 },
  distance: { flexShrink: 0, fontSize: 26, lineHeight: 32, fontVariant: ['tabular-nums'] },
  speed: { fontSize: 44, lineHeight: 50, fontVariant: ['tabular-nums'] },
  drive: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  last: { flexDirection: 'row', gap: 10, marginHorizontal: SIDE },
  search: {
    minWidth: 52,
    minHeight: 52,
    borderRadius: 26,
    paddingHorizontal: 15,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  note: { marginHorizontal: SIDE, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 8 },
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
