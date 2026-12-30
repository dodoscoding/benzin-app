import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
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

const GAP = 10;
/** Of the page and of the row inside it. */
const SIDE = 16;

/** The driver's own places, the ones to confirm and one to add. `trips` changes with the history. */
export function PlaceTiles({ trips }: { trips: readonly unknown[] }) {
  const c = useColors();
  const width = Math.floor((useWindowDimensions().width - 2 * SIDE - 2 * GAP) / 3);
  const [open, setOpen] = useState<OpenPlace>();
  const [all, showAll] = useState(false);
  const { named, suggested, stops } = useMemo(() => {
    void trips; // read again whenever these change
    return readPlaces();
  }, [trips]);
  const tiles = [
    ...named.map((place) => ({
      key: `${place.id}`,
      icon: placeIcon(place.kind, place.icon),
      title: nameOf(place),
      below: place.auto ? t('Otomatik') : t('{n} kez', { n: place.visits }),
      asks: false,
      opens: { how: 'change', place } as OpenPlace,
    })),
    ...suggested.map((place) => ({
      key: `${place.latitude},${place.longitude}`,
      icon: placeIcon(place.guess),
      title: shortQuestion(place.guess),
      below: place.guess === 'other' ? t('Adlandır') : t('Onayla'),
      asks: true,
      opens: { how: 'confirm', place } as OpenPlace,
    })),
    {
      key: 'add',
      icon: 'plus' as const,
      title: t('Yer ekle'),
      below: '',
      asks: true,
      opens: { how: 'add', stops } as OpenPlace,
    },
  ];
  return (
    <>
      {named.length > 0 && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Yerlerim')}
          onPress={() => showAll(true)}
          style={(p) => [s.heading, pressed(p)]}
        >
          <Txt kind="heading" color={c.text} style={s.flex}>
            {t('Yerlerim')}
          </Txt>
          <Txt kind="button" color={c.accent}>
            {t('Tümü')}
          </Txt>
        </Pressable>
      )}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={s.row}
        contentContainerStyle={s.tiles}
      >
        {tiles.map(({ key, icon, title, below, asks, opens }) => (
          <Pressable
            key={key}
            accessibilityRole="button"
            accessibilityLabel={[title, below].filter(Boolean).join(', ')}
            onPress={() => setOpen(opens)}
            style={(p) => [
              s.tile,
              { width },
              asks
                ? { borderColor: c.muted, borderStyle: 'dashed' }
                : { borderColor: c.panel, backgroundColor: c.panel },
              pressed(p),
            ]}
          >
            <View style={[s.icon, !asks && { backgroundColor: c.accent + '26' }]}>
              <Icon name={icon} color={asks ? c.muted : c.accent} size={24} />
            </View>
            <Txt kind="button" color={c.text} numberOfLines={1} adjustsFontSizeToFit>
              {title}
            </Txt>
            {!!below && (
              <Txt
                kind="small"
                color={asks ? c.accent : c.muted}
                numberOfLines={1}
                style={asks && s.strong}
              >
                {below}
              </Txt>
            )}
          </Pressable>
        ))}
      </ScrollView>
      {all && <MyPlaces places={named} stops={stops} close={() => showAll(false)} />}
      {open && <PlaceEditor open={open} close={() => setOpen(undefined)} />}
    </>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  heading: { minHeight: 44, flexDirection: 'row', alignItems: 'center' },
  // To the edges of the screen, so that tiles leave under them.
  row: { marginHorizontal: -SIDE, flexGrow: 0 },
  tiles: { paddingHorizontal: SIDE, gap: GAP },
  tile: { minHeight: 118, borderRadius: 22, borderWidth: 1.5, padding: 11 },
  icon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  strong: { fontWeight: '600' },
});
