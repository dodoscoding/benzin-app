import { memo, useEffect, useId, useRef, useState } from 'react';
import {
  type GestureResponderEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { selected } from '../haptics';
import { useColors } from './colors';

const HEIGHT = 74;
const FADE = 56;

/** The marks, apart from the ruler so that they aren't drawn again at every step. */
const Marks = memo(function Marks({
  steps,
  gap,
  long,
  label,
}: {
  steps: number;
  gap: number;
  long: number;
  label: (step: number) => string;
}) {
  const c = useColors();
  return Array.from({ length: steps + 1 }, (_, i) => {
    const named = i % long === 0;
    return (
      <View key={i} style={{ width: gap, alignItems: 'center' }}>
        <View
          style={{
            width: named ? 3 : 2,
            height: named ? 34 : 18,
            marginTop: named ? 4 : 12,
            borderRadius: 2,
            backgroundColor: named ? c.text : c.muted,
            opacity: named ? 0.85 : 0.5,
          }}
        />
        {named && (
          <Text maxFontSizeMultiplier={1.2} style={[s.label, { color: c.muted }]}>
            {label(i)}
          </Text>
        )}
      </View>
    );
  });
});

/**
 * A ruler that slides under a fixed mark, for every amount of fuel. It is a native scroll view, so it
 * glides and rests on a step, and the page around it can't scroll along. Each step is felt.
 */
export function Ruler({
  step,
  steps,
  gap,
  long,
  label,
  onStep,
  ground,
}: {
  /** The step under the mark, or null while nothing is chosen: then it rests in the middle. */
  step: number | null;
  steps: number;
  /** The distance between two marks. */
  gap: number;
  /** Every how many steps a long mark with its label stands. Keep `label` the same function. */
  long: number;
  label: (step: number) => string;
  onStep: (step: number) => void;
  /** The colour it stands on, into which its ends fade. */
  ground: string;
}) {
  const c = useColors();
  const id = useId();
  const [width, setWidth] = useState(0);
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const resting = step ?? Math.round(steps / 2);
  /** The step under the mark now, as far as the screen around it knows. */
  const under = useRef(resting);
  /** Whether a finger moved it last. Where the app puts it is no choice of the driver's. */
  const byFinger = useRef(false);
  const [start] = useState(resting);

  useEffect(() => {
    if (!width || under.current === resting) return;
    // The amount was typed or cleared, so the ruler follows.
    under.current = resting;
    byFinger.current = false;
    scroller.current?.scrollTo({ x: resting * gap, animated: false });
  }, [resting, width, gap]);

  const arrive = (at: number) => {
    under.current = at;
    selected();
    onStep(at);
  };
  const onScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!byFinger.current) return;
    const at = Math.max(0, Math.min(steps, Math.round(nativeEvent.contentOffset.x / gap)));
    if (at !== under.current) arrive(at);
  };
  const onPress = ({ nativeEvent }: GestureResponderEvent) => {
    if (!Number.isFinite(nativeEvent.locationX)) return;
    const at = Math.max(0, Math.min(steps, Math.floor(nativeEvent.locationX / gap)));
    byFinger.current = false;
    if (at !== under.current || step === null) arrive(at);
    scroller.current?.scrollTo({ x: at * gap, animated: true });
  };
  return (
    <View
      style={{ height: HEIGHT }}
      onLayout={({ nativeEvent }) => setWidth(nativeEvent.layout.width)}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {width > 0 && (
        <ScrollView
          ref={scroller}
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={gap}
          decelerationRate="fast"
          scrollEventThrottle={16}
          keyboardShouldPersistTaps="handled"
          contentOffset={{ x: start * gap, y: 0 }}
          // Again once there is something to scroll: the offset above may come too early.
          onContentSizeChange={() => {
            scroller.current?.scrollTo({ x: under.current * gap, animated: false });
          }}
          onScrollBeginDrag={() => {
            byFinger.current = true;
            // Touching it is a choice, also of the step that is under the mark already.
            if (step === null) arrive(under.current);
          }}
          onScroll={onScroll}
          // Half a gap less, because every mark stands in the middle of its own gap.
          contentContainerStyle={{ paddingHorizontal: (width - gap) / 2 }}
        >
          <Pressable accessible={false} onPress={onPress}>
            <View pointerEvents="none" style={{ flexDirection: 'row', height: HEIGHT }}>
              <Marks steps={steps} gap={gap} long={long} label={label} />
            </View>
          </Pressable>
        </ScrollView>
      )}
      {(['left', 'right'] as const).map((side) => (
        <Svg
          key={side}
          pointerEvents="none"
          width={FADE}
          height={HEIGHT}
          style={{ position: 'absolute', top: 0, [side]: 0 }}
        >
          <Defs>
            <LinearGradient id={id + side} x1={side === 'left' ? 0 : 1} x2={side === 'left' ? 1 : 0}>
              <Stop offset="0" stopColor={ground} />
              <Stop offset="1" stopColor={ground} stopOpacity="0" />
            </LinearGradient>
          </Defs>
          <Rect width={FADE} height={HEIGHT} fill={`url(#${id + side})`} />
        </Svg>
      ))}
      <View pointerEvents="none" style={s.markRow}>
        <View style={[s.mark, { backgroundColor: step === null ? c.muted : c.accent }]} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  // Wider than its mark, so that the text isn't cut.
  label: { width: 60, textAlign: 'center', fontSize: 13, lineHeight: 18, marginTop: 8, fontWeight: '500' },
  markRow: { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center' },
  mark: { width: 5, height: 46, borderRadius: 3 },
});
