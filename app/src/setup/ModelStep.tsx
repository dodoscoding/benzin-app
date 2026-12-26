import { useMemo } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useColors } from '../screens/colors';
import { findModels } from './carFinder';
import { Link, mix } from './ui';
import { Wash } from './Wash';
import { t } from '../i18n';

/** Six cars that are common in Cyprus, painted by scripts/setup-tiles.mjs. */
const TILES = [
  { name: 'Toyota Vitz', tone: '#225297', picture: require('./tiles/toyota-vitz.png') },
  { name: 'Mazda Demio', tone: '#b31b28', picture: require('./tiles/mazda-demio.png') },
  { name: 'Honda Fit', tone: '#a6b0bb', picture: require('./tiles/honda-fit.png') },
  { name: 'Toyota Aqua', tone: '#f6f5ef', picture: require('./tiles/toyota-aqua.png') },
  { name: 'Honda Vezel', tone: '#145646', picture: require('./tiles/honda-vezel.png') },
  { name: 'Nissan March', tone: '#7927da', picture: require('./tiles/nissan-march.png') },
];
/** More than this is quicker to narrow down by typing on. */
const SHOWN = 30;

export function ModelStep({
  query,
  onQuery,
  onModel,
  onManual,
}: {
  query: string;
  onQuery: (query: string) => void;
  onModel: (model: string) => void;
  onManual: () => void;
}) {
  const c = useColors();
  const found = useMemo(() => findModels(query), [query]);
  return (
    <View style={{ gap: 12 }}>
      <TextInput
        accessibilityLabel={t('Aracını ara')}
        placeholder={t('Marka veya model')}
        placeholderTextColor={c.muted}
        value={query}
        onChangeText={onQuery}
        autoCorrect={false}
        clearButtonMode="always"
        returnKeyType="search"
        style={[s.search, { color: c.text, backgroundColor: c.panel, borderColor: c.line }]}
      />
      {query.trim() === '' ? (
        <>
          <Text style={{ color: c.muted }}>{t('Kıbrıs’ta yaygın')}</Text>
          <View style={s.tiles}>
            {TILES.map(({ name, tone, picture }) => (
              <Pressable
                key={name}
                accessibilityRole="button"
                onPress={() => onModel(name)}
                style={({ pressed }) => [s.tile, { opacity: pressed ? 0.7 : 1 }]}
              >
                <Wash top={mix(tone, c.bg, 0.12)} bottom={mix(tone, c.bg, 0.26)} />
                <Image accessible={false} source={picture} resizeMode="contain" style={s.picture} />
                <Text style={[s.name, { color: c.text }]}>{name}</Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : (
        <View style={[s.list, { backgroundColor: c.panel }]}>
          {found.slice(0, SHOWN).map(({ name, same }) => (
            <Pressable
              key={name}
              accessibilityRole="button"
              onPress={() => onModel(name)}
              style={[s.result, { borderColor: c.line }]}
            >
              <Text style={[s.model, { color: c.text }]}>{name}</Text>
              {same && (
                <Text style={{ color: c.muted }}>{t('{model} ile aynı', { model: same })}</Text>
              )}
            </Pressable>
          ))}
          {found.length === 0 && (
            <Text style={[s.result, { color: c.muted }]}>{t('Bu aramayla eşleşen araç yok.')}</Text>
          )}
          {found.length > SHOWN && (
            <Text style={[s.result, { color: c.muted }]}>{t('Devamı için yazmayı sürdür.')}</Text>
          )}
        </View>
      )}
      <Link label={t('Aracımı bulamadım')} onPress={onManual} />
    </View>
  );
}

const s = StyleSheet.create({
  search: { fontSize: 17, padding: 14, borderRadius: 14, borderWidth: 1 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 12 },
  tile: { width: '48%', borderRadius: 22, overflow: 'hidden', padding: 8, paddingBottom: 14 },
  picture: { width: '100%', height: undefined, aspectRatio: 1.5 },
  name: { textAlign: 'center', fontWeight: '600', fontSize: 16 },
  list: { borderRadius: 18, overflow: 'hidden' },
  result: {
    minHeight: 56,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  model: { fontSize: 16, fontWeight: '600', flexShrink: 1 },
});
