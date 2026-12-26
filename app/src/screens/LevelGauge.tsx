import { useRef, useState } from 'react';
import {
  AccessibilityInfo,
  type GestureResponderEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { LEVEL_NAMES, levelAt, levelName, stepLevel } from './level';
import { useColors } from './colors';
import { selected } from '../haptics';

const LABEL = 'Yakıt seviyesi';

/**
 * The level as read from the car's own gauge, set by tapping or dragging along a tank that looks like
 * the one on the main screen. Null while nothing is chosen.
 */
export function LevelGauge({
  level,
  onChange,
  ground,
  onSideways,
}: {
  /** The empty tank's colour, where the gauge stands on a panel. */
  ground?: string;
  level: number | null;
  onChange: (level: number | null) => void;
  /** Tells the page to stop scrolling while a sideways drag sets the level. */
  onSideways?: (active: boolean) => void;
}) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const touch = useRef<{
    id: number | string;
    from: { x: number; y: number };
    /** Where on the tank the finger landed. */
    at: number;
    sideways: boolean;
  } | null>(null);
  // A step past either end changes nothing, so it isn't felt.
  const choose = (next: number | null) => {
    if (next === level) return;
    selected();
    onChange(next);
  };
  const release = () => {
    if (touch.current?.sideways) onSideways?.(false);
    touch.current = null;
  };
  // Another finger may be on the tank too, so look for the one that sets the level.
  const heldIn = ({ nativeEvent }: GestureResponderEvent) =>
    nativeEvent.changedTouches.find((t) => t.identifier === touch.current?.id);
  const chosen = level !== null;
  // In the liquid once there is room for it, else beside it.
  const inside = chosen && level >= 0.375;
  return (
    <View style={{ gap: 8 }}>
      <View style={s.head}>
        <Text style={{ color: c.text, flexShrink: 1 }}>
          Göstergedeki yakıt seviyesi (isteğe bağlı)
        </Text>
        {chosen && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Seviye seçimini temizle"
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            onPress={() => {
              choose(null);
              // The button is gone now, so VoiceOver has to be told what it did.
              AccessibilityInfo.announceForAccessibilityWithOptions(levelName(null), {
                queue: true,
              });
            }}
          >
            <Text style={[s.strong, { color: c.accent }]}>Temizle</Text>
          </Pressable>
        )}
      </View>
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={LABEL}
        accessibilityValue={{ text: levelName(level) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) =>
          choose(stepLevel(level, e.nativeEvent.actionName === 'increment' ? 1 : -1))
        }
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={[s.tank, { backgroundColor: ground ?? c.panel, borderColor: c.line }]}
        // Touch events, as on the tank bar of the main screen.
        onTouchStart={({ nativeEvent: e }) => {
          if (touch.current) return;
          touch.current = {
            id: e.identifier,
            from: { x: e.pageX, y: e.pageY },
            at: e.locationX,
            sideways: false,
          };
        }}
        onTouchMove={(event) => {
          const held = touch.current,
            e = heldIn(event);
          if (!held || !e || !width) return;
          const dx = e.pageX - held.from.x,
            dy = e.pageY - held.from.y;
          if (!held.sideways) {
            // Decided once, before iOS starts to scroll the page.
            if (Math.abs(dy) > 4 && Math.abs(dy) >= Math.abs(dx)) return release();
            if (Math.abs(dx) <= 4) return;
            held.sideways = true;
            onSideways?.(true);
          }
          choose(levelAt(held.at + dx, width));
        }}
        onTouchEnd={(event) => {
          if (!heldIn(event)) return;
          // A finger that stayed in place was a tap.
          if (touch.current && !touch.current.sideways && width)
            choose(levelAt(touch.current.at, width));
          release();
        }}
        onTouchCancel={release}
      >
        {/* Nothing in here takes the touch, so that its place is always measured on the tank. */}
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          {chosen && (
            <View style={[s.liquid, { width: `${level * 100}%`, backgroundColor: c.accent }]} />
          )}
          {LEVEL_NAMES.slice(1, -1).map((name, i) => {
            const at = (i + 1) / (LEVEL_NAMES.length - 1);
            return (
              <View
                key={name}
                style={[
                  s.mark,
                  {
                    left: `${at * 100}%`,
                    height: at === 0.5 ? 18 : at % 0.25 === 0 ? 13 : 7,
                    backgroundColor: chosen && at < level ? c.onAccent : c.muted,
                  },
                ]}
              />
            );
          })}
          {chosen ? (
            <Text
              maxFontSizeMultiplier={1.2}
              style={[
                s.value,
                inside
                  ? { left: 20, color: c.onAccent }
                  : { left: `${level * 100}%`, marginLeft: 22, color: c.text },
              ]}
            >
              {levelName(level)}
            </Text>
          ) : (
            <Text maxFontSizeMultiplier={1.3} style={[s.hint, { color: c.accent }]}>
              Dokun veya kaydır
            </Text>
          )}
          {/* The handle says that the level can be dragged. */}
          {chosen && (
            <View
              style={[
                s.handle,
                level === 0
                  ? { left: 8, backgroundColor: c.accent }
                  : { left: `${level * 100}%`, marginLeft: -12, backgroundColor: c.onAccent },
              ]}
            />
          )}
        </View>
      </View>
      <View style={s.ends} accessible={false} importantForAccessibility="no-hide-descendants">
        <Text style={[s.end, { color: c.muted }]}>Boş</Text>
        <Text style={[s.end, { color: c.muted }]}>Yarım</Text>
        <Text style={[s.end, { color: c.muted }]}>Dolu</Text>
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  head: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
    minHeight: 24,
  },
  strong: { fontSize: 15, fontWeight: '600' },
  tank: { height: 72, borderRadius: 26, borderWidth: 1, overflow: 'hidden' },
  liquid: { position: 'absolute', left: 0, top: 0, bottom: 0 },
  mark: { position: 'absolute', bottom: 0, width: 2, marginLeft: -1 },
  value: {
    position: 'absolute',
    top: 12,
    fontSize: 30,
    lineHeight: 38,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  hint: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 20,
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '600',
    textAlign: 'center',
  },
  handle: { position: 'absolute', top: 18, width: 5, height: 30, borderRadius: 3 },
  ends: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 6 },
  end: { fontSize: 13, lineHeight: 18 },
});
