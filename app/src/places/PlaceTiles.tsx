import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet } from 'react-native';
import { t } from '../i18n';
import { useColors } from '../screens/colors';
import { Icon } from '../screens/MainScreen';
import { pressed, Txt } from '../screens/tripParts';
import { nameOf } from './names';
import { placeIcon } from './placeIcon';
import type { OpenPlace } from './editor';
import { MyPlaces } from './MyPlaces';
import { PlaceEditor } from './PlaceEditor';
import { readPlaces } from './store';
import { shortQuestion } from './tiles';

/** The driver's own places, the ones to confirm and a button to add one, beside the page's title. `trips` changes with the history. */
export function PlaceTiles({ trips }: { trips: readonly unknown[] }) {
  const c = useColors();
  const [open, setOpen] = useState<OpenPlace>();
  const [all, showAll] = useState(false);
  const { named, suggested, stops } = useMemo(() => {
    void trips; // read again whenever these change
    return readPlaces();
  }, [trips]);
  const only = named.length === 1 ? named[0] : undefined;
  return (
    <>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={s.row}
        contentContainerStyle={s.chips}
      >
        {suggested.map((place) => (
          <Chip
            key={`${place.latitude},${place.longitude}`}
            icon={placeIcon(place.guess)}
            label={shortQuestion(place.guess)}
            asks
            onPress={() => setOpen({ how: 'confirm', place })}
          />
        ))}
        {only ? (
          <Chip
            icon={placeIcon(only.kind, only.icon)}
            label={nameOf(only)}
            onPress={() => setOpen({ how: 'change', place: only })}
          />
        ) : (
          named.length > 0 && (
            <Chip icon="place" label={t('Yerlerim')} onPress={() => showAll(true)} />
          )
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Yer ekle')}
          onPress={() => setOpen({ how: 'add', stops })}
          style={(p) => [s.chip, s.add, { backgroundColor: c.panel }, pressed(p)]}
        >
          <Icon name="plus" color={c.accent} size={22} />
        </Pressable>
      </ScrollView>
      {all && <MyPlaces places={named} stops={stops} close={() => showAll(false)} />}
      {open && <PlaceEditor open={open} close={() => setOpen(undefined)} />}
    </>
  );
}

function Chip({
  icon,
  label,
  asks = false,
  onPress,
}: {
  icon: ReturnType<typeof placeIcon>;
  label: string;
  /** To be confirmed. */
  asks?: boolean;
  onPress: () => void;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={(p) => [
        s.chip,
        asks ? { borderColor: c.muted, borderWidth: 1.5 } : { backgroundColor: c.panel },
        asks && s.asks,
        pressed(p),
      ]}
    >
      <Icon name={icon} color={c.accent} size={19} />
      <Txt
        kind="button"
        color={c.text}
        numberOfLines={1}
        maxFontSizeMultiplier={1.2}
        style={s.label}
      >
        {label}
      </Txt>
    </Pressable>
  );
}

const s = StyleSheet.create({
  // Takes what the title leaves, and has its chips at the right.
  row: { flex: 1 },
  chips: { flexGrow: 1, justifyContent: 'flex-end', gap: 8 },
  chip: {
    height: 44,
    borderRadius: 22,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
  },
  asks: { borderStyle: 'dashed' },
  add: { width: 44, paddingHorizontal: 0, justifyContent: 'center' },
  label: { fontSize: 15, maxWidth: 130 },
});
