import {
  AccessibilityInfo,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { selected } from '../haptics';
import { useColors } from './colors';
import { LEVEL_STEPS, levelName, stepLevel } from './level';
import { PullTank } from './PullTank';
import { number } from './trips';
import { t } from '../i18n';

/** How far the value in the tank grows with the text size, as the tank's height is fixed. */
const TANK_TEXT = 1.3;

/** The level as read from the car's own gauge, pulled on a tank as in the fuel form. Null while nothing is chosen. */
export function LevelGauge({
  level,
  onChange,
  tankLitres,
  onHold,
  clearable = true,
  title = t('Göstergedeki yakıt (isteğe bağlı)'),
}: {
  level: number | null;
  onChange: (level: number | null) => void;
  /** Says how many litres the level is about. */
  tankLitres?: number;
  /** Tells the page to stop scrolling while a finger pulls the fuel. */
  onHold: (active: boolean) => void;
  /** Whether the choice can be taken back. */
  clearable?: boolean;
  title?: string;
}) {
  const c = useColors();
  const chosen = level !== null;
  const tankText = Math.min(useWindowDimensions().fontScale, TANK_TEXT);
  // A pull inside the same step changes nothing, so it isn't felt.
  const choose = (next: number) => {
    if (next === level) return;
    selected();
    onChange(next);
  };
  return (
    <View style={{ gap: 10 }}>
      <View style={s.head}>
        <Text style={{ color: c.text, flexShrink: 1 }}>{title}</Text>
        {chosen && clearable && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Seviye seçimini temizle')}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            onPress={() => {
              onChange(null);
              // The button is gone now, so VoiceOver has to be told what it did.
              AccessibilityInfo.announceForAccessibilityWithOptions(levelName(null), {
                queue: true,
              });
            }}
          >
            <Text style={[s.strong, { color: c.accent }]}>{t('Temizle')}</Text>
          </Pressable>
        )}
      </View>
      <PullTank
        quarters
        level={level ?? 0}
        amount={
          chosen ? (
            <Text maxFontSizeMultiplier={TANK_TEXT} style={s.value}>
              {levelName(level)}
            </Text>
          ) : (
            <Text maxFontSizeMultiplier={1.2} style={s.hint}>
              {t('Göstergendeki yere kadar çek')}
            </Text>
          )
        }
        amountWidth={chosen ? (24 * levelName(level).length + 12) * tankText : 230}
        onPull={(to) => choose(Math.round(to * LEVEL_STEPS) / LEVEL_STEPS)}
        onHold={onHold}
        label={t('Yakıt seviyesi')}
        value={levelName(level)}
        onStep={(step) => choose(stepLevel(level, step))}
      />
      <Text style={[s.litres, { color: c.muted }]}>
        {chosen && tankLitres
          ? t('yaklaşık {litres} litre', { litres: number(level * tankLitres) })
          : ' '}
      </Text>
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
  value: { color: '#fff', fontSize: 42, fontWeight: '600', letterSpacing: -1 },
  hint: { color: '#c3cedb', fontSize: 16 },
  litres: { fontSize: 15, lineHeight: 20 },
});
