import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import type { ReadRoute } from '../fuel/historySource';
import { GarageImage, savedFinish } from '../garage/GarageScreen';
import { t } from '../i18n';
import { Drawn } from './CarCard';
import { lightAt, roadIn } from './daylight';
import { Icon } from './MainScreen';
import { SceneBackground } from './SceneBackground';
import { speeds, speedShares } from './speed';
import { STANDING_HEIGHT, WHEELS_UP } from './StandingCar';
import { SpeedBar, Txt } from './tripParts';
import { dayName, number, timeText, totals, type Drive } from './trips';

const HEIGHT = 218;
/** How far the car's wheels stand above the lower edge. */
const WHEELS = 78;
/** The car's part of the width. */
const CAR = 0.47;
const WHITE = '#ffffff';

/** The last day with trips: what it adds up to, and the car on the road in the light of its last trip. */
export function DayCard({
  trips,
  carId,
  width,
  readRoute,
  now,
}: {
  /** Of one day, the last first. */
  trips: readonly Drive[];
  carId?: number;
  width: number;
  readRoute?: ReadRoute;
  now?: number;
}) {
  const own = useMemo(() => trips.filter(({ excluded }) => !excluded), [trips]);
  const routes = useMemo(() => own.map((trip) => readRoute?.(trip) ?? []), [own, readRoute]);
  const shares = useMemo(() => speedShares(...routes), [routes]);
  const { km, litres, elapsed } = totals(own);
  const [mirrored, setMirrored] = useState(false);
  const [failed, setFailed] = useState(false);
  const finish = carId === undefined ? null : savedFinish(carId);
  const photo = !!finish && !failed;
  const road = roadIn(lightAt(trips[0].startedAt, routes[0]?.[0]));
  const day = dayName(trips[0], now);
  const count = own.length === 1 ? t('1 yolculuk') : t('{n} yolculuk', { n: own.length });
  const distance = number(km, 1);
  const time = timeText(elapsed);
  const fuel = `${number(litres, 1)} L`;
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={[day, count, `${distance} km`, time, fuel].join(', ')}
      style={s.card}
    >
      <SceneBackground
        scene={road}
        width={width}
        wheels={WHEELS}
        side={!photo && carId !== undefined}
        mirrored={photo && mirrored}
      />
      {carId !== undefined && (
        // As large as on the main screen, and then made smaller with its shadow and its light.
        <View style={[s.car, { width, transform: [{ scale: CAR }] }]}>
          {photo ? (
            <GarageImage
              key={finish.id + finish.color}
              finish={finish}
              road={road}
              roadWidth={width}
              onMirrored={setMirrored}
              onFailed={() => setFailed(true)}
              fallback={null}
            />
          ) : (
            <Drawn id={carId} road={road} width={width} />
          )}
        </View>
      )}
      <Shade width={width} />
      <View style={s.texts}>
        <Txt kind="button" color={WHITE} numberOfLines={1} maxFontSizeMultiplier={1.15}>
          {day}
          <Txt color="#dfe5ed" style={s.count}>
            {' · ' + count}
          </Txt>
        </Txt>
        <Txt color={WHITE} numberOfLines={1} maxFontSizeMultiplier={1.1} style={s.km}>
          {distance}
          <Txt color={WHITE} style={s.unit}>
            {' km'}
          </Txt>
        </Txt>
        <View style={s.facts}>
          <Icon name="clock" color={WHITE} size={18} />
          <Txt kind="button" color={WHITE} maxFontSizeMultiplier={1.1}>
            {time}
          </Txt>
          <View style={s.gap} />
          <Icon name="pump" color={WHITE} size={18} />
          <Txt kind="button" color={WHITE} maxFontSizeMultiplier={1.1}>
            {fuel}
          </Txt>
        </View>
      </View>
      {shares && (
        <View style={s.speeds}>
          <SpeedBar shares={shares} />
          <View style={s.legend}>
            {speeds.map(({ from, color }, i) => (
              <View key={from} style={s.speed}>
                <View style={[s.dot, { backgroundColor: color }]} />
                <Txt color="#dfe5ed" maxFontSizeMultiplier={1.1} style={s.small}>
                  {i < speeds.length - 1
                    ? `${from}–${speeds[i + 1].from}`
                    : `${from}+ ${t('km/sa')}`}
                </Txt>
              </View>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

/** Behind the texts, at the left and at the bottom. */
function Shade({ width }: { width: number }) {
  return (
    <Svg width={width} height={HEIGHT} pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id="dayLeft" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#0b1019" stopOpacity={0.75} />
          <Stop offset="0.45" stopColor="#0b1019" stopOpacity={0.4} />
          <Stop offset="0.72" stopColor="#0b1019" stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id="dayLow" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0.55" stopColor="#0b1019" stopOpacity={0} />
          <Stop offset="0.86" stopColor="#0b1019" stopOpacity={0.85} />
        </LinearGradient>
      </Defs>
      <Rect width={width} height={HEIGHT} fill="url(#dayLeft)" />
      <Rect width={width} height={HEIGHT} fill="url(#dayLow)" />
    </Svg>
  );
}

const s = StyleSheet.create({
  card: { height: HEIGHT, borderRadius: 28, overflow: 'hidden' },
  car: {
    position: 'absolute',
    right: -6,
    bottom: WHEELS - WHEELS_UP * CAR,
    height: STANDING_HEIGHT,
    transformOrigin: 'right bottom',
  },
  texts: { paddingHorizontal: 20, paddingTop: 18 },
  count: { fontWeight: '500' },
  km: {
    fontSize: 50,
    lineHeight: 60,
    fontWeight: '700',
    letterSpacing: -1.6,
    fontVariant: ['tabular-nums'],
  },
  unit: { fontSize: 20, fontWeight: '700', letterSpacing: 0 },
  facts: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6 },
  gap: { width: 4 },
  speeds: { position: 'absolute', left: 20, right: 20, bottom: 17, gap: 8 },
  legend: { flexDirection: 'row', justifyContent: 'space-between' },
  speed: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
  small: { fontSize: 12, lineHeight: 16, fontWeight: '500' },
});
