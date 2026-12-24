import {
  Component,
  type ComponentRef,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react';
import { Animated, StyleSheet, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Svg, { ClipPath, Defs, G, Path } from 'react-native-svg';
import { liquidRested } from '../haptics';
import { dark, useColors } from './colors';
import { tankDisplay } from './main';
import { barInView, type Box, LIMIT_SECONDS, openingAt, SHRINK_AT } from './opening';
import { Star } from './Star';
import { TankMarks } from './TankBar';
import { createLiquid, follow, kick, wave } from './tank';
import { useReducedMotion } from './useReducedMotion';

const STAR_WIDTH = 136;

type Props = {
  /** The tank bar it lands on. */
  bar: RefObject<ComponentRef<typeof View> | null>;
  litres: number | null;
  capacity: number;
  low: boolean;
  /** The app isn't on screen yet: the black screen stands and no time passes. */
  waiting: boolean;
  /** Called once it has nothing more to show, also when it failed. */
  onDone: () => void;
};

/** The phone as the tank, over the main screen, which is there underneath all along. */
export function OpeningOverlay(props: Props) {
  return (
    <Boundary onError={props.onDone}>
      <Overlay {...props} />
    </Boundary>
  );
}

// Whatever goes wrong in here, the main screen is simply there.
class Boundary extends Component<
  { onError: () => void; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error('Opening failed', error);
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Between two "#rrggbb" colours. */
function blend(from: string, to: string, p: number) {
  const channel = (colour: string, i: number) => parseInt(colour.slice(i, i + 2), 16);
  return `rgb(${[1, 3, 5].map((i) => Math.round(channel(from, i) * (1 - p) + channel(to, i) * p))})`;
}

function Overlay({ bar, litres, capacity, low, waiting, onDone }: Props) {
  const c = useColors();
  const reduced = useReducedMotion();
  const window = useWindowDimensions();
  const { target, percent } = tankDisplay(litres, capacity);
  // As it was at the start: a change underneath doesn't restart it.
  const [start] = useState(() => ({
    screen: { width: window.width, height: window.height },
    level: litres === null ? null : target,
    percent,
  }));
  const [shown, setShown] = useState(() => ({
    pose: openingAt(0, { ...start, bar: null, reduced: true }),
    front: '',
    back: '',
  }));
  const [skip] = useState(() => new Animated.Value(1));
  const felt = useRef(false);
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });

  useEffect(() => {
    if (waiting) return;
    const limit = setTimeout(() => done.current(), LIMIT_SECONDS * 1000);
    return () => clearTimeout(limit);
  }, [waiting]);

  useEffect(() => {
    // Until it is known, the black screen with the star stands, which both versions start with.
    if (waiting || reduced === undefined) return;
    const liquid = createLiquid();
    kick(liquid, 4);
    let place: Box | null = null,
      first = 0,
      last = 0,
      raf = 0;
    const animate = (ms: number) => {
      // A throw in here would not reach the boundary above.
      try {
        if (!first) first = last = ms;
        const t = (ms - first) / 1000;
        if (!reduced && t < SHRINK_AT) {
          bar.current?.measureInWindow((x, y, width, height) => {
            const box = { x, y, width, height };
            place = barInView(box, start.screen) ? box : null;
          });
        }
        const pose = openingAt(t, { ...start, bar: place, reduced });
        const steps = Math.min(6, Math.floor((ms - last) * 0.06));
        if (steps > 0) {
          last = steps === 6 ? ms : last + steps / 0.06;
          for (let i = steps - 1; i >= 0; i--) follow(liquid, pose.level, t - i / 60);
        }
        liquid.fraction = pose.level;
        const drawn = {
          ...liquid,
          displacement: liquid.displacement.map((d) => d * pose.swell),
        };
        // The bar's own clock, so that both ripple alike while one fades into the other.
        const time = ms / 1000;
        setShown({
          pose,
          front: wave(drawn, pose.along, time, false, true, pose.across),
          back: wave(drawn, pose.along, time, true, true, pose.across),
        });
        if (pose.rested && !felt.current) {
          felt.current = true;
          liquidRested();
        }
        if (pose.done) done.current();
        else raf = requestAnimationFrame(animate);
      } catch (error) {
        console.error('Opening failed', error);
        done.current();
      }
    };
    raf = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(raf);
  }, [waiting, reduced, bar, start]);

  const end = () => {
    felt.current = true; // no tap for an opening that was skipped
    Animated.timing(skip, {
      toValue: 0,
      duration: 100,
      useNativeDriver: true,
    }).start(() => done.current());
  };

  const { pose, front, back } = shown;
  const { frame, star } = pose;
  // The black screen has the dark blue and amber; the bar it lands on has the theme's.
  const themed = 1 - pose.black;
  const fill = blend(low ? dark.amber : dark.accent, low ? c.amber : c.accent, themed);
  const marks = (color: string) => (
    <TankMarks
      width={frame.width}
      height={frame.height}
      level={start.level ?? 0}
      percent={start.percent}
      color={color}
    />
  );
  // Puts the liquid, which fills along x, into the frame at its turn.
  const turned =
    `translate(${frame.width / 2} ${frame.height / 2}) rotate(${pose.turn - 90}) ` +
    `translate(${-pose.along / 2} ${-pose.across / 2})`;
  return (
    // It takes every touch, so a tap that skips it presses nothing underneath.
    <Animated.View
      accessibilityElementsHidden
      style={[StyleSheet.absoluteFill, { opacity: skip }]}
      onStartShouldSetResponder={() => true}
      onTouchStart={end}
    >
      {/* The main screen's own status bar returns once this one is gone. */}
      {pose.black > 0.5 && pose.fade < 0.5 && <StatusBar style="light" />}
      <View style={[StyleSheet.absoluteFill, { opacity: 1 - pose.fade }]}>
        <View
          style={{
            position: 'absolute',
            left: frame.x,
            top: frame.y,
            width: frame.width,
            height: frame.height,
            borderRadius: pose.radius,
            overflow: 'hidden',
            backgroundColor: c.panel,
          }}
        >
          <View
            style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: pose.black }]}
          />
          {!!front && (
            <Svg width={start.screen.width} height={start.screen.height}>
              <Defs>
                <ClipPath id="opening">
                  <Path d={front} transform={turned} />
                </ClipPath>
              </Defs>
              {pose.marks > 0 && <G opacity={pose.marks}>{marks(c.text)}</G>}
              <G transform={turned}>
                <Path d={back} fill={fill} opacity={0.4} />
                <Path d={front} fill={fill} />
              </G>
              {pose.marks > 0 && (
                <G clipPath="url(#opening)" opacity={pose.marks}>
                  {marks(low ? c.onAmber : c.onAccent)}
                </G>
              )}
            </Svg>
          )}
        </View>
        <View
          style={{
            position: 'absolute',
            left: star.x - STAR_WIDTH / 2,
            // The star is 638 by 569.
            top: star.y - (STAR_WIDTH * 638) / 569 / 2,
            opacity: star.opacity,
            transform: [{ rotate: `${star.tilt}rad` }, { scale: star.scale }],
          }}
        >
          <Star width={STAR_WIDTH} />
        </View>
      </View>
    </Animated.View>
  );
}
