import { AccessibilityInfo, Pressable, StyleSheet, Text, View } from 'react-native';
import { LEVEL_NAMES, levelName, stepLevel } from './level';
import { useColors } from './colors';
import { selected } from '../haptics';

const LABEL = 'Yakıt seviyesi';

/** The level as read from the car's own gauge. Null while nothing is chosen. */
export function LevelGauge({
  level,
  onChange,
  ground,
}: {
  /** The buttons' colour, where the gauge stands on a panel. */
  ground?: string;
  level: number | null;
  onChange: (level: number | null) => void;
}) {
  const c = useColors();
  // A step past either end changes nothing, so it isn't felt.
  const choose = (next: number | null) => {
    if (next !== level) selected();
    onChange(next);
  };
  // The buttons don't hold the value, so VoiceOver has to be told what they did.
  const press = (next: number | null) => {
    choose(next);
    AccessibilityInfo.announceForAccessibilityWithOptions(levelName(next), {
      queue: true,
    });
  };
  const button = (step: -1 | 1, sign: string, label: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => press(stepLevel(level, step))}
      style={({ pressed }) => [
        s.button,
        { backgroundColor: ground ?? c.panel, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Text style={[s.sign, { color: c.text }]}>{sign}</Text>
    </Pressable>
  );
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: c.text }}>Göstergedeki yakıt seviyesi (isteğe bağlı)</Text>
      <View style={s.row}>
        {button(-1, '−', 'Seviyeyi azalt')}
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={LABEL}
          accessibilityValue={{ text: levelName(level) }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) =>
            choose(stepLevel(level, e.nativeEvent.actionName === 'increment' ? 1 : -1))
          }
          style={{ flex: 1 }}
        >
          <View style={s.ticks}>
            {LEVEL_NAMES.map((name) => {
              const chosen = name === levelName(level);
              return (
                <View
                  key={name}
                  style={{
                    width: chosen ? 6 : 2,
                    height: chosen ? 30 : 14,
                    borderRadius: 3,
                    backgroundColor: chosen ? c.accent : c.muted,
                  }}
                />
              );
            })}
          </View>
          <View style={s.ends}>
            <Text style={{ color: c.muted }}>Boş</Text>
            <Text style={[s.value, { color: c.text }]}>{levelName(level)}</Text>
            <Text style={{ color: c.muted }}>Dolu</Text>
          </View>
        </View>
        {button(1, '+', 'Seviyeyi artır')}
      </View>
      {level !== null && (
        <Pressable accessibilityRole="button" onPress={() => press(null)} style={s.clear}>
          <Text style={{ color: c.accent }}>Seçimi temizle</Text>
        </Pressable>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  button: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sign: { fontSize: 24 },
  ticks: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 30,
  },
  ends: { flexDirection: 'row', justifyContent: 'space-between' },
  value: { fontWeight: '600' },
  clear: {
    minHeight: 44,
    alignSelf: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
});
