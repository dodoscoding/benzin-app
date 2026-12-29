import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { t } from '../i18n';
import { useColors } from './colors';
import { Icon } from './MainScreen';
import { onSceneChanged, savedScene } from './savedScene';
import { SceneBackground } from './SceneBackground';
import { pressed, Txt } from './tripParts';

/** Lowers the picture until its horizon is just above the sheet, as no car stands on this road. */
const LOWERED = -14;

/** The road of the main screen, or undefined with "Sade". */
export function useRoad() {
  const [scene, setScene] = useState(savedScene);
  // It also changes by itself, with the weather and the time of day.
  useEffect(() => onSceneChanged(() => setScene(savedScene())), []);
  return scene === 'plain' ? undefined : scene;
}

/** The top of the trips page: the road chosen on the main screen, with the distance in its sky. */
export function TripsHero({
  road,
  label,
  value,
  facts,
  back,
  onAll,
  onHeight,
  children,
}: {
  road: ReturnType<typeof useRoad>;
  /** What the distance is of, as "Son 7 gün". */
  label?: string;
  /** The distance in km. */
  value?: string;
  facts?: string;
  back?: () => void;
  /** Set while a single bar is chosen. */
  onAll?: () => void;
  /** Told how high the road is, without the sheet over it. */
  onHeight?: (height: number) => void;
  /** Stands on the page's own colour, over the lower edge of the road. */
  children: ReactNode;
}) {
  const c = useColors();
  const { width } = useWindowDimensions();
  const text = road ? '#ffffff' : c.text;
  const muted = road ? '#eef2f7' : c.muted;
  const shadow = road && s.shadow;
  return (
    <>
      <View
        onLayout={(e) => onHeight?.(e.nativeEvent.layout.height)}
        style={[s.top, road && (value ? s.sky : s.emptySky)]}
      >
        {road && (
          <>
            {/* The low sun has to be beside the numbers, not behind them. */}
            <SceneBackground
              scene={road}
              width={width}
              wheels={LOWERED}
              side={false}
              mirrored={road === 'sunset'}
            />
            {/* So that white is easy to read on a bright sky too. */}
            <View pointerEvents="none" style={s.shade}>
              <Svg width="100%" height="100%">
                <Defs>
                  <LinearGradient id="tripsShade" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor="#0b121c" stopOpacity={0} />
                    <Stop offset="0.35" stopColor="#0b121c" stopOpacity={0.32} />
                    <Stop offset="0.7" stopColor="#0b121c" stopOpacity={0.36} />
                    <Stop offset="1" stopColor="#0b121c" stopOpacity={0} />
                  </LinearGradient>
                </Defs>
                <Rect width="100%" height="100%" fill="url(#tripsShade)" />
              </Svg>
            </View>
          </>
        )}
        <View style={[s.row, back && s.withBack]}>
          {back && (
            <Pressable
              accessibilityLabel={t('Geri')}
              accessibilityRole="button"
              onPress={back}
              style={(p) => [s.circle, pressed(p)]}
            >
              <Icon name="back" color={text} size={24} />
            </Pressable>
          )}
          <Txt accessibilityRole="header" color={text} style={[s.title, shadow]}>
            {t('Yolculuklar')}
          </Txt>
          {onAll && (
            <Pressable
              accessibilityRole="button"
              onPress={onAll}
              style={(p) => [s.all, { backgroundColor: road ? '#0b121c8c' : c.panel }, pressed(p)]}
            >
              <Txt kind="button" color={road ? text : c.accent} style={{ fontSize: 15 }}>
                {t('Hepsini göster')}
              </Txt>
            </Pressable>
          )}
        </View>
        {value && (
          <View accessible style={s.numbers}>
            <Txt kind="button" color={muted} style={[s.label, shadow]}>
              {label}
            </Txt>
            <Txt
              color={text}
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.4}
              style={[s.value, shadow]}
            >
              {value}
              <Txt color={muted} style={s.unit}>
                {' km'}
              </Txt>
            </Txt>
            <Txt kind="button" color={muted} style={[s.label, shadow]}>
              {facts}
            </Txt>
          </View>
        )}
      </View>
      <View style={[s.sheet, road && [s.onRoad, { backgroundColor: c.bg }]]}>{children}</View>
    </>
  );
}

const s = StyleSheet.create({
  top: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 14 },
  sky: { paddingBottom: 104 },
  emptySky: { paddingBottom: 150 },
  shade: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: -120,
    bottom: 0,
    height: undefined,
  },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 44 },
  withBack: { marginLeft: -10, gap: 4 },
  circle: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 26, lineHeight: 34, fontWeight: '700', flex: 1 },
  all: {
    minHeight: 44,
    borderRadius: 22,
    paddingHorizontal: 16,
    justifyContent: 'center',
  },
  numbers: { marginTop: 12 },
  label: { fontSize: 15 },
  value: {
    fontSize: 60,
    lineHeight: 68,
    fontWeight: '700',
    letterSpacing: -1.5,
    fontVariant: ['tabular-nums'],
  },
  unit: { fontSize: 24, fontWeight: '600', letterSpacing: 0 },
  shadow: {
    textShadowColor: '#0b121c73',
    textShadowRadius: 10,
    textShadowOffset: { width: 0, height: 1 },
  },
  sheet: { paddingHorizontal: 22, gap: 12 },
  onRoad: {
    marginTop: -28,
    paddingTop: 18,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
});
