import { type ReactNode, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { dark } from './colors';
import { ScreenLiquid } from './ScreenLiquid';
import { COVERED_AT, CURTAIN_SECONDS, curtainLevel } from './tutorialExample';
import { useReducedMotion } from './useReducedMotion';
import { WelcomeScreen } from './WelcomeScreen';

/** The welcome screen and the car form, with the liquid that leads from one into the other. */
export function Intro({
  welcome,
  onStart,
  onReceive,
  onTestPage,
  children,
}: {
  welcome: boolean;
  /** Shows the car form. */
  onStart: () => void;
  onReceive: () => void;
  onTestPage: () => void;
  /** The car form, shown when `welcome` is over. It is told while the liquid still covers it. */
  children: (covered: boolean) => ReactNode;
}) {
  const reduced = useReducedMotion();
  const [rising, setRising] = useState(false);
  return (
    <View style={s.fill}>
      {welcome ? (
        <WelcomeScreen
          // With Reduce Motion the page changes at once.
          onStart={() => (reduced === false ? setRising(true) : onStart())}
          onReceive={onReceive}
          onTestPage={onTestPage}
        />
      ) : (
        // The form keeps its place here when the curtain goes, so it isn't mounted anew.
        <View style={s.fill} accessibilityElementsHidden={rising}>
          {children(rising)}
        </View>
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
