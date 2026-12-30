import { Pressable, StyleSheet, Text, View } from 'react-native';
import { toneColors, useColors } from '../screens/colors';
import { Icon } from '../screens/MainScreen';
import { useLocalDay } from '../screens/useLocalDay';
import {
  daysLeft,
  dueSoon,
  KIND_ICONS,
  KIND_NAMES,
  KINDS,
  leftText,
  timeLeft,
  toneOf,
} from './due';
import { activeDueDates } from './store';
import { t } from '../i18n';

/**
 * The seyrüsefer and insurance of the car on the main screen. Always there, also before a date is
 * entered, so that nobody has to look for it. Names other cars only when theirs end soon.
 */
export function PapersCard({ carId, onOpen }: { carId: number; onOpen: () => void }) {
  const c = useColors();
  const now = useLocalDay();
  const dues = activeDueDates();
  const others = dueSoon(dues, now).filter((due) => due.carId !== carId);
  const opens = {
    accessibilityRole: 'button',
    accessibilityHint: t('Tarihleri eklemek veya değiştirmek için açar'),
    onPress: onOpen,
  } as const;
  return (
    <View style={s.card}>
      <View style={s.tiles}>
        {KINDS.map((kind) => {
          const due = dues.find((d) => d.carId === carId && d.kind === kind);
          const days = due && daysLeft(due.day, now);
          const left = days === undefined ? undefined : timeLeft(days);
          // A date that is near or over fills its tile.
          const { color, on } = toneColors(c, due && toneOf(due, now));
          return (
            <Pressable
              key={kind}
              {...opens}
              accessibilityLabel={`${t(KIND_NAMES[kind])}, ${
                days === undefined ? t('Son günü girilmedi') : leftText(days)
              }`}
              style={({ pressed }) => [
                s.tile,
                { backgroundColor: on ? color : c.panel, opacity: pressed ? 0.65 : 1 },
              ]}
            >
              <View style={s.head}>
                <Text
                  maxFontSizeMultiplier={1.3}
                  style={[s.name, { color: on ?? c.text }]}
                >
                  {t(KIND_NAMES[kind])}
                </Text>
                <Icon name={KIND_ICONS[kind]} color={on ?? c.muted} size={22} />
              </View>
              {left ? (
                <View style={s.left}>
                  <Text
                    maxFontSizeMultiplier={1.3}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    // A word takes more room than a number.
                    style={[
                      s.big,
                      (days === 0 || days === 1) && s.word,
                      { color: on ?? color },
                    ]}
                  >
                    {left.big}
                  </Text>
                  <Text style={[s.words, { color: on ?? c.muted }]}>{left.small}</Text>
                </View>
              ) : (
                <Text style={[s.add, { color }]}>{t('+ Tarih ekle')}</Text>
              )}
            </Pressable>
          );
        })}
      </View>
      {others.length > 0 && (
        <Pressable {...opens} style={({ pressed }) => [s.others, { opacity: pressed ? 0.65 : 1 }]}>
          {others.map((due) => (
            <Text
              key={due.carId + due.kind}
              style={[s.other, { color: toneColors(c, toneOf(due, now)).color }]}
            >
              {due.carName} · {t(KIND_NAMES[due.kind])} {leftText(daysLeft(due.day, now))}
            </Text>
          ))}
        </Pressable>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  card: { marginTop: 12, gap: 4 },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: {
    flex: 1,
    minHeight: 104,
    borderRadius: 22,
    paddingVertical: 14,
    paddingHorizontal: 16,
    justifyContent: 'space-between',
    gap: 8,
  },
  head: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  name: { fontSize: 15, fontWeight: '600', flexShrink: 1 },
  left: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 5 },
  big: { fontSize: 36, fontWeight: '700', letterSpacing: -1.2, fontVariant: ['tabular-nums'] },
  word: { fontSize: 24, letterSpacing: -0.5 },
  words: { fontSize: 14, flexShrink: 1 },
  add: { fontSize: 17, fontWeight: '600' },
  others: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 4, gap: 4 },
  other: { fontSize: 13, fontWeight: '600' },
});
