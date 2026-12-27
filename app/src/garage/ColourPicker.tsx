import { type ReactNode, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  Modal,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type GestureResponderEvent,
  type NativeTouchEvent,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useColors } from '../screens/colors';
import { PopupHost } from '../popup/PopupHost';
import { useReducedMotion } from '../screens/useReducedMotion';
import { hexToHsv, hsvToHex, hueAt, shadeAt, stepHue, stepShade, type Hsv } from './colour';
import { t } from '../i18n';

/** Any colour for the car. Shown while it is mounted. */
export function ColourPicker({
  color,
  car,
  onDone,
  onCancel,
}: {
  color: string;
  /** The car in the given colour. */
  car: (color: string) => ReactNode;
  onDone: (color: string) => void;
  onCancel: () => void;
}) {
  const c = useColors();
  const reduced = useReducedMotion();
  const [hsv, setHsv] = useState(() => hexToHsv(color));
  // Every colour is a whole new picture, so the car waits for the finger to lift.
  const [painted, setPainted] = useState(color);
  const [dragging, setDragging] = useState(false);
  const latest = useRef(hsv);
  const move = (next: Hsv) => {
    latest.current = next;
    setHsv(next);
  };
  const paint = () => {
    setDragging(false);
    setPainted(hsvToHex(latest.current));
  };
  const step = (next: Hsv) => {
    move(next);
    paint();
  };
  // The value of a chosen action isn't read out by itself.
  const vivid = (by: 1 | -1) => {
    step(stepShade(latest.current, 's', by));
    AccessibilityInfo.announceForAccessibility(shadeText(latest.current));
  };
  const hex = hsvToHex(hsv);
  const hueOnly = hsvToHex({ h: hsv.h, s: 1, v: 1 });
  const link = (label: string, onPress: () => void) => (
    <Pressable accessibilityRole="button" onPress={onPress} style={s.link}>
      <Text style={[s.linkText, { color: c.accent }]}>{label}</Text>
    </Pressable>
  );
  return (
    <Modal animationType={reduced === false ? 'slide' : 'none'} onRequestClose={onCancel}>
      {/* Kept as a view, so that the page's VoiceOver modality doesn't hide the popup. */}
      <View collapsable={false} style={{ flex: 1 }}>
        <SafeAreaView
          style={{ flex: 1, backgroundColor: c.bg }}
          accessibilityViewIsModal
          onAccessibilityEscape={onCancel}
        >
          <View style={s.header}>
            {link(t('Vazgeç'), onCancel)}
            <Text accessibilityRole="header" style={[s.title, { color: c.text }]}>
              {t('Başka ton')}
            </Text>
            {link(t('Tamam'), () => onDone(hex))}
          </View>
          <ScrollView scrollEnabled={!dragging} contentContainerStyle={s.page}>
            {car(painted)}
            <View style={s.pick}>
              <View style={{ flex: 31, backgroundColor: hex }} />
              <Area
                label={t('Parlaklık ve canlılık')}
                value={shadeText(hsv)}
                hint={t(
                  'Yukarı veya aşağı kaydırınca parlaklık değişir. Canlılık için eylemleri kullan.',
                )}
                actions={[
                  { label: t('Daha canlı'), run: () => vivid(1) },
                  { label: t('Daha soluk'), run: () => vivid(-1) },
                ]}
                style={{ flex: 69 }}
                onStart={() => setDragging(true)}
                onMove={(x, y) => move(shadeAt(latest.current, x, y))}
                onEnd={paint}
                onStep={(by) => step(stepShade(latest.current, 'v', by))}
              >
                <Svg width="100%" height="100%">
                  <Defs>
                    <LinearGradient id="saturation" x1="0" y1="0" x2="1" y2="0">
                      <Stop offset="0" stopColor="#ffffff" />
                      <Stop offset="1" stopColor={hueOnly} />
                    </LinearGradient>
                    <LinearGradient id="brightness" x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0" stopColor="#000000" stopOpacity="0" />
                      <Stop offset="1" stopColor="#000000" />
                    </LinearGradient>
                  </Defs>
                  <Rect width="100%" height="100%" fill="url(#saturation)" />
                  <Rect width="100%" height="100%" fill="url(#brightness)" />
                </Svg>
                <Knob color={hex} left={hsv.s} top={1 - hsv.v} />
              </Area>
            </View>
            <Area
              label={t('Renk tonu')}
              value={t('{n} derece', { n: Math.round(hsv.h) })}
              style={s.hue}
              onStart={() => setDragging(true)}
              onMove={(x) => move(hueAt(latest.current, x))}
              onEnd={paint}
              onStep={(by) => step(stepHue(latest.current, by))}
            >
              <View style={s.track}>
                <Svg width="100%" height="100%">
                  <Defs>
                    <LinearGradient id="hues" x1="0" y1="0" x2="1" y2="0">
                      {Array.from({ length: 7 }, (_, i) => (
                        <Stop
                          key={i}
                          offset={i / 6}
                          stopColor={hsvToHex({ h: i * 60, s: 1, v: 1 })}
                        />
                      ))}
                    </LinearGradient>
                  </Defs>
                  <Rect width="100%" height="100%" rx="6" fill="url(#hues)" />
                </Svg>
              </View>
              <Knob color={hueOnly} left={hsv.h / 360} top={0.5} />
            </Area>
          </ScrollView>
        </SafeAreaView>
      </View>
      <PopupHost />
    </Modal>
  );
}

const shadeText = ({ s, v }: Hsv) =>
  t('Parlaklık yüzde {light}, canlılık yüzde {vivid}', {
    light: Math.round(v * 100),
    vivid: Math.round(s * 100),
  });

function Knob({ color, left, top }: { color: string; left: number; top: number }) {
  return (
    <View
      style={[s.knob, { backgroundColor: color, left: `${left * 100}%`, top: `${top * 100}%` }]}
    />
  );
}

/** A control that is dragged by touch events, as the tutorial's road is, and stepped by VoiceOver. */
function Area({
  label,
  value,
  style,
  children,
  onStart,
  onMove,
  onEnd,
  onStep,
  hint,
  actions = [],
}: {
  hint?: string;
  /** What VoiceOver can do beside stepping. */
  actions?: { label: string; run: () => void }[];
  label: string;
  value: string;
  style: object;
  children: ReactNode;
  onStart: () => void;
  /** Where the finger is, as shares of the width and the height. */
  onMove: (x: number, y: number) => void;
  onEnd: () => void;
  onStep: (step: 1 | -1) => void;
}) {
  const size = useRef({ width: 1, height: 1 });
  const touch = useRef<{ id: number | string; left: number; top: number } | null>(null);
  const at = (e: NativeTouchEvent) => {
    const { left, top } = touch.current!;
    onMove((e.pageX - left) / size.current.width, (e.pageY - top) / size.current.height);
  };
  const heldIn = ({ nativeEvent }: GestureResponderEvent) =>
    nativeEvent.changedTouches.find((t) => t.identifier === touch.current?.id);
  const released = (event: GestureResponderEvent) => {
    if (!heldIn(event)) return;
    touch.current = null;
    onEnd();
  };
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: value }}
      accessibilityHint={hint}
      accessibilityActions={[
        { name: 'increment' },
        { name: 'decrement' },
        ...actions.map(({ label: name }) => ({ name, label: name })),
      ]}
      onAccessibilityAction={({ nativeEvent: { actionName } }) => {
        if (actionName === 'increment') onStep(1);
        else if (actionName === 'decrement') onStep(-1);
        else actions.find((action) => action.label === actionName)?.run();
      }}
      style={style}
      onLayout={({ nativeEvent: { layout } }) => (size.current = layout)}
      onTouchStart={({ nativeEvent: e }) => {
        if (touch.current && e.touches.some((t) => t.identifier === touch.current?.id)) return;
        // The children take no touches, so the place is the one in this view.
        touch.current = {
          id: e.identifier,
          left: e.pageX - e.locationX,
          top: e.pageY - e.locationY,
        };
        onStart();
        at(e);
      }}
      onTouchMove={(event) => {
        const e = heldIn(event);
        if (e) at(e);
      }}
      onTouchEnd={released}
      onTouchCancel={released}
    >
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        {children}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    gap: 8,
  },
  link: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  linkText: { fontSize: 17, fontWeight: '600' },
  title: { fontSize: 17, fontWeight: '600', flexShrink: 1 },
  page: { gap: 14, paddingBottom: 30 },
  pick: { flexDirection: 'row', height: 210 },
  hue: { height: 44, marginHorizontal: 22 },
  track: { position: 'absolute', left: 0, right: 0, top: 16, height: 12 },
  knob: {
    position: 'absolute',
    width: 30,
    height: 30,
    marginLeft: -15,
    marginTop: -15,
    borderRadius: 15,
    borderWidth: 3,
    borderColor: '#ffffff',
    boxShadow: '0 1px 5px #00000088',
  },
});
