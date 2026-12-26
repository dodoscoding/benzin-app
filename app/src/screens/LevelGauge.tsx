import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';
import { useColors } from './colors';
import { LEVEL_STEPS, levelMark, levelName, stepLevel } from './level';
import { Ruler } from './Ruler';
import { number } from './trips';

/** The level as read from the car's own gauge, set on a ruler. Null while nothing is chosen. */
export function LevelGauge({
  level,
  onChange,
  tankLitres,
  ground,
  title = 'Göstergedeki yakıt (isteğe bağlı)',
}: {
  level: number | null;
  onChange: (level: number | null) => void;
  /** Says how many litres the level is about. */
  tankLitres?: number;
  /** The colour it stands on. */
  ground: string;
  title?: string;
}) {
  const c = useColors();
  const chosen = level !== null;
  return (
    <View style={{ gap: 6 }}>
      <View style={s.head}>
        <Text style={{ color: c.text, flexShrink: 1 }}>{title}</Text>
        {chosen && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Seviye seçimini temizle"
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            onPress={() => {
              onChange(null);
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
        accessibilityLabel="Yakıt seviyesi"
        accessibilityValue={{ text: levelName(level) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) =>
          onChange(stepLevel(level, e.nativeEvent.actionName === 'increment' ? 1 : -1))
        }
      >
        <View style={s.amount}>
          <Text
            maxFontSizeMultiplier={1.2}
            style={[s.value, { color: chosen ? c.text : c.muted }]}
          >
            {chosen ? levelName(level) : '–'}
          </Text>
          <Text style={[s.litres, { color: c.muted }]}>
            {!chosen
              ? 'Cetveli kaydır'
              : tankLitres
                ? `yaklaşık ${number(level * tankLitres)} litre`
                : ' '}
          </Text>
        </View>
        <Ruler
          step={level === null ? null : Math.round(level * LEVEL_STEPS)}
          steps={LEVEL_STEPS}
          gap={16}
          long={LEVEL_STEPS / 4}
          label={levelMark}
          onStep={(step) => onChange(step / LEVEL_STEPS)}
          ground={ground}
        />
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
  amount: { alignItems: 'center', marginBottom: 10 },
  value: { fontSize: 44, lineHeight: 52, fontWeight: '700', fontVariant: ['tabular-nums'] },
  litres: { fontSize: 15, lineHeight: 20 },
});
