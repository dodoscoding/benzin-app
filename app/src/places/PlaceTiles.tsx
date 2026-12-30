import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { t } from '../i18n';
import { useColors } from '../screens/colors';
import { Icon } from '../screens/MainScreen';
import { pressed, Txt } from '../screens/tripParts';
import { nameOf } from './names';
import { markColor, placeIcon } from './placeIcon';
import { PlaceSheet, type OpenPlace } from './PlaceSheet';
import { readPlaces } from './store';
import { shortQuestion } from './tiles';

const GAP = 10;
/** Of the page and of the row inside it. */
const SIDE = 16;

/** The driver's own places, the ones to confirm and one to add. `trips` changes with the history. */
export function PlaceTiles({ trips }: { trips: readonly unknown[] }) {
  const c = useColors();
  const [open, setOpen] = useState<OpenPlace>();
  const { named, suggested, stops } = useMemo(() => {
    void trips; // read again whenever these change
    return readPlaces();
  }, [trips]);
  const tiles = [
    ...named.map((place) => ({
      key: `${place.id}`,
      icon: placeIcon(place.kind),
      color: markColor(place.kind),
      title: nameOf(place),
      below: place.auto ? t('Otomatik') : t('{n} kez', { n: place.visits }),
      asks: false,
      opens: { how: 'change', place } as OpenPlace,
    })),
    ...suggested.map((place) => ({
      key: `${place.latitude},${place.longitude}`,
      icon: placeIcon(place.guess),
      color: undefined,
      title: shortQuestion(place.guess),
      below: place.guess === 'other' ? t('Adlandır') : t('Onayla'),
      asks: true,
      opens: { how: 'confirm', place } as OpenPlace,
    })),
    {
      key: 'add',
      icon: 'plus' as const,
      color: undefined,
      title: t('Yer ekle'),
      below: '',
      asks: true,
      opens: { how: 'add', stops } as OpenPlace,
    },
  ];
  return (
    <>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={s.row}
        contentContainerStyle={s.tiles}
      >
        {tiles.map(({ key, icon, color, title, below, asks, opens }) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={[title, below].filter(Boolean).join(', ')}
            onPress={() => setOpen(opens)}
            style={(p) => [
              s.tile,
              asks
                ? { borderColor: c.line, borderStyle: 'dashed' }
                : { borderColor: c.panel, backgroundColor: c.panel },
              pressed(p),
            ]}
          >
            <View style={[s.icon, { backgroundColor: color ?? c.accent + '26' }]}>
              <Icon name={icon} color={color ? '#ffffff' : c.accent} size={19} />
            </View>
            <View style={s.texts}>
              <Txt kind="button" color={c.text} numberOfLines={1}>
                {title}
              </Txt>
              {!!below && (
                <Txt
                  kind="small"
                  color={asks ? c.accent : c.muted}
                  numberOfLines={1}
                  style={s.below}
                >
                  {below}
                </Txt>
              )}
            </View>
          </Pressable>
        ))}
      </ScrollView>
      {open && <PlaceSheet open={open} close={() => setOpen(undefined)} />}
    </>
  );
}

const s = StyleSheet.create({
  // To the edges of the screen, so that tiles leave under them.
  row: { marginHorizontal: -SIDE, flexGrow: 0 },
  tiles: { paddingHorizontal: SIDE, gap: GAP },
  tile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 60,
    borderRadius: 30,
    borderWidth: 1.5,
    paddingLeft: 10,
    paddingRight: 18,
  },
  icon: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  texts: { maxWidth: 150 },
  below: { fontSize: 13, lineHeight: 17 },
});
