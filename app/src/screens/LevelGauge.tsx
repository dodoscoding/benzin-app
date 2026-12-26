import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';
import { selected } from '../haptics';
import { useColors } from './colors';
import { LEVEL_STEPS, levelName, stepLevel } from './level';
import { PullTank } from './PullTank';
import { number } from './trips';

/** The level as read from the car's own gauge, pulled on a tank as in the fuel form. Null while nothing is chosen. */
export function LevelGauge({
  level,
  onChange,
  tankLitres,
  ground,
  onHold,
  title = 'Göstergedeki yakıt (isteğe bağlı)',
}: {
  level: number | null;
  onChange: (level: number | null) => void;
  /** Says how many litres the level is about. */
  tankLitres?: number;
  /** The empty tank's colour. */
  ground: string;
  /** Tells the page to stop scrolling while a finger pulls the fuel. */
  onHold: (active: boolean) => void;
  title?: string;
}) {
  const c = useColors();
  const chosen = level !== null;
  // A pull inside the same step changes nothing, so it isn't felt.
  const choose = (next: number) => {
    if (next === level) return;
    selected();
    onChange(next);
  };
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
        <View style={s.amount}>
          <Text
            maxFontSizeMultiplier={1.2}
            style={[s.value, { color: chosen ? c.text : c.muted }]}
          >
            {chosen ? levelName(level) : '–'}
          </Text>
          <Text style={[s.litres, { color: c.muted }]}>
            {!chosen
              ? 'Yakıtı göstergedeki yere kadar çek'
              : tankLitres
                ? `yaklaşık ${number(level * tankLitres)} litre`
                : ' '}
          </Text>
        </View>
      <PullTank
        round
        level={level ?? 0}
        onPull={(to) => choose(Math.round(to * LEVEL_STEPS) / LEVEL_STEPS)}
        onHold={onHold}
        label="Yakıt seviyesi"
        value={levelName(level)}
        onStep={(step) => choose(stepLevel(level, step))}
        ground={ground}
      />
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
  amount: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginBottom: 6 },
  value: { fontSize: 44, lineHeight: 52, fontWeight: '700', fontVariant: ['tabular-nums'] },
  litres: { fontSize: 15, lineHeight: 20, flexShrink: 1 },
});
