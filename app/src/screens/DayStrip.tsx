import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useColors } from './colors';
import { Txt } from './tripParts';
import { number, type Day } from './trips';

const BAR = 40;
const CELL = 50;

/** The days side by side, today on the right, each with a bar for its distance. */
export function DayStrip({
  days,
  chosen,
  onChoose,
}: {
  /** The newest first. */
  days: readonly Day[];
  chosen: string;
  onChoose: (key: string) => void;
}) {
  const c = useColors();
  const longest = Math.max(1, ...days.map(({ km }) => km));
  return (
    <FlatList
      horizontal
      inverted
      data={days}
      keyExtractor={({ key }) => key}
      extraData={chosen}
      getItemLayout={(_, index) => ({ length: CELL, offset: CELL * index, index })}
      showsHorizontalScrollIndicator={false}
      style={s.strip}
      contentContainerStyle={{ paddingHorizontal: 17 }}
      renderItem={({ item: day }) => {
        const selected = day.key === chosen;
        const empty = day.trips.length === 0;
        const text = selected ? c.onAccent : empty ? c.muted : c.text;
        return (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${day.title}, ${number(day.km, 1)} km`}
            accessibilityState={{ selected, disabled: empty }}
            disabled={empty}
            onPress={() => onChoose(day.key)}
            style={[s.day, selected && { backgroundColor: c.accent }]}
          >
            <View style={s.track}>
              <View
                style={{
                  width: 8,
                  height: empty ? 4 : Math.max(8, (day.km / longest) * BAR),
                  borderRadius: 4,
                  backgroundColor: selected ? c.onAccent : empty ? c.line : c.accent,
                }}
              />
            </View>
            <Txt kind="button" maxFontSizeMultiplier={1.2} color={text} style={s.number}>
              {day.number}
            </Txt>
            <Txt
              maxFontSizeMultiplier={1.2}
              color={selected ? c.onAccent : c.muted}
              style={s.weekday}
            >
              {day.weekday}
            </Txt>
          </Pressable>
        );
      }}
    />
  );
}

const s = StyleSheet.create({
  strip: { marginHorizontal: -22, flexGrow: 0 },
  day: {
    width: CELL - 4,
    marginHorizontal: 2,
    alignItems: 'center',
    borderRadius: 18,
    paddingTop: 10,
    paddingBottom: 8,
  },
  track: { height: BAR, justifyContent: 'flex-end', marginBottom: 6 },
  number: { fontSize: 17 },
  weekday: { fontSize: 12, lineHeight: 16 },
});
