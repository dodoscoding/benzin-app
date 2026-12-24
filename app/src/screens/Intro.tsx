import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { dark } from './colors';
import { ScreenLiquid } from './ScreenLiquid';
import { Tutorial } from './Tutorial';
import { COVERED_AT, CURTAIN_SECONDS, curtainLevel } from './tutorialExample';
import { useReducedMotion } from './useReducedMotion';
import { WelcomeScreen } from './WelcomeScreen';

/** The welcome screen and the tutorial, with the liquid that leads from one into the other. */
export function Intro({
  page,
  reopened,
  onStart,
  onLeave,
  onTestPage,
}: {
  page: 'welcome' | 'tutorial';
  /** The tutorial was opened from the main screen. */
  reopened: boolean;
  /** Shows the tutorial. */
  onStart: () => void;
  onLeave: () => void;
  onTestPage: () => void;
}) {
  const reduced = useReducedMotion();
  const [rising, setRising] = useState(false);
  return (
    <View style={s.fill}>
      {page === 'welcome' ? (
        <WelcomeScreen
          // With Reduce Motion the page changes at once.
          onStart={() => (reduced === false ? setRising(true) : onStart())}
          onTestPage={onTestPage}
        />
      ) : (
        <Tutorial reopened={reopened} covered={rising} onLeave={onLeave} />
      )}
      {rising && <Curtain onCovered={onStart} onDone={() => setRising(false)} />}
    </View>
  );
}

/** Takes every touch for as long as it is there. */
function Curtain({ onCovered, onDone }: { onCovered: () => void; onDone: () => void }) {
  const covered = useRef(false);
  return (
    // Kept as a native view: a flattened one would let touches through to the page underneath.
    <View collapsable={false} style={StyleSheet.absoluteFill}>
      <ScreenLiquid
        level={curtainLevel}
        seconds={CURTAIN_SECONDS}
        color={dark.accent}
        reduced={false}
        onFrame={(t) => {
          if (covered.current || t < COVERED_AT) return;
          covered.current = true;
          onCovered();
        }}
        onRest={onDone}
      />
    </View>
  );
}

const s = StyleSheet.create({ fill: { flex: 1 } });
