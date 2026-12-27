import {
  Component,
  type ComponentRef,
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useRef,
  useState,
} from 'react';
import { Animated, StyleSheet, useWindowDimensions, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import { liquidRested } from '../haptics';
import { dark } from './colors';
import { tankDisplay } from './main';
import { barInView, type Box, LIMIT_SECONDS, openingAt, SHRINK_AT } from './opening';
import { Star } from './Star';
import { backColor, FuelDefs, GLASS, TankMarks, TankRim } from './TankLook';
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
  /** The main screen is in view, so the black screen fades in instead of cutting to it. */
  returning: boolean;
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

function Overlay({ bar, litres, capacity, low, waiting, returning, onDone }: Props) {
  const id = useId();
  const reduced = useReducedMotion();
  const window = useWindowDimensions();
  const { target, percent } = tankDisplay(litres, capacity);
  const level = litres === null ? null : target;
  // As it was at the start: a change doesn't restart it.
  const [screen] = useState(() => ({ width: window.width, height: window.height }));
  const [shown, setShown] = useState(() => ({
    pose: openingAt(0, { screen, level, bar: null, reduced: true }),
    front: '',
    back: '',
  }));
  // The whole overlay's opacity: up from 0 on a return, down to 0 when it is skipped.
  const [skip] = useState(() => new Animated.Value(returning ? 0 : 1));
  const felt = useRef(false);
  const done = useRef(onDone);
  // Live, as the bar underneath is: a location point can change it while this plays.
  const live = useRef(level);
  useEffect(() => {
    done.current = onDone;
    live.current = level;
  });

  useEffect(() => {
    if (!returning) return;
    // Also with Reduce Motion, as a fade is no movement. A tap's own fade takes over from it.
    Animated.timing(skip, { toValue: 1, duration: 150, useNativeDriver: true }).start();
  }, [returning, skip]);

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
        if (!first) {
          first = ms;
          // Off the 60 Hz step, or a frame that comes a little early would not be drawn.
          last = ms - 4;
        }
        const t = (ms - first) / 1000;
        if (!reduced && t < SHRINK_AT) {
          bar.current?.measureInWindow((x, y, width, height) => {
            const box = { x, y, width, height };
            place = barInView(box, screen) ? box : null;
          });
        }
        const pose = openingAt(t, { screen, level: live.current, bar: place, reduced });
        const steps = Math.min(6, Math.floor((ms - last) * 0.06));
        if (steps > 0) {
          last = steps === 6 ? ms : last + steps / 0.06;
          for (let i = steps - 1; i >= 0; i--) follow(liquid, pose.level, t - i / 60);
        }
        // Only as often as the springs move, so that a 120 Hz screen doesn't draw twice.
        if (steps > 0 || pose.done) {
          liquid.fraction = pose.level;
          const drawn = {
            ...liquid,
            displacement: liquid.displacement.map((d) => d * pose.swell),
          };
          // The bar's own clock, so that both ripple alike while one fades into the other.
          const time = ms / 1000;
          setShown({
            pose,
            front: wave(drawn, pose.along, time, false, 1, pose.across),
            back: wave(drawn, pose.along, time, true, 1, pose.across),
          });
        }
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
  }, [waiting, reduced, bar, screen]);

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
  // The black screen has the flat blue and amber; they turn into the bar's fuel as the black goes.
  const themed = 1 - pose.black;
  const flat = low ? dark.amber : dark.accent;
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
            backgroundColor: GLASS,
          }}
        >
          <View
            style={[StyleSheet.absoluteFill, { backgroundColor: '#000', opacity: pose.black }]}
          />
          {!!front && (
            <Svg width={screen.width} height={screen.height}>
              <Defs>
                <ClipPath id={id + 'c'}>
                  <Path d={front} />
                </ClipPath>
                <FuelDefs id={id} edge={pose.level * pose.along} low={low} />
              </Defs>
              <G transform={turned}>
                {pose.black > 0 && <Path d={back} fill={flat} opacity={0.35 * pose.black} />}
                {themed > 0 && <Path d={back} fill={backColor(low)} opacity={0.35 * themed} />}
                <G clipPath={`url(#${id}c)`}>
                  <Rect width={pose.along} height={pose.across} fill={flat} />
                  {/* Not while it is all black: drawing the whole screen unseen costs time. */}
                  {themed > 0 &&
                    ['f', 's'].map((layer) => (
                      <Rect
                        key={layer}
                        width={pose.along}
                        height={pose.across}
                        fill={`url(#${id}${layer})`}
                        opacity={themed}
                      />
                    ))}
                </G>
              </G>
              {pose.marks > 0 && (
                <G opacity={pose.marks}>
                  <TankMarks
                    width={frame.width}
                    height={frame.height}
                    quarters
                    level={level ?? 0}
                    percent={percent}
                  />
                  <TankRim width={frame.width} height={frame.height} radius={pose.radius} />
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
