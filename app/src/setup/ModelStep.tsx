import { useEffect, useMemo } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useColors } from '../screens/colors';
import { searchModels } from './carFinder';
import { MAKES } from './makes';
import { Link } from './ui';
import { t } from '../i18n';

/** More than this is quicker to narrow down by typing on. */
const SHOWN = 30;
const ROWS = Array.from({ length: MAKES.length / 3 }, (_, i) => MAKES.slice(3 * i, 3 * i + 3));

export function ModelStep({
  query,
  onQuery,
  onMake,
  onModel,
  onManual,
}: {
  query: string;
  onQuery: (query: string) => void;
  onMake: (make: string) => void;
  onModel: (model: string) => void;
  onManual: () => void;
}) {
  const c = useColors();
  const search = useMemo(() => searchModels(query), [query]);
  const found = search.models;
  const note =
    search.how === 'corrected'
      ? t('“{typed}” yerine “{corrected}” gösteriliyor.', {
          typed: query.trim(),
          corrected: search.corrected,
        }) + (search.words ? ' ' + t('“{words}” eşleşmedi.', { words: search.words }) : '')
      : search.how === 'ignored'
        ? t('“{words}” eşleşmedi, geri kalanına göre gösteriliyor.', { words: search.words })
        : '';
  // Read out once the typing pauses, not on every key.
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => AccessibilityInfo.announceForAccessibility(note), 1000);
    return () => clearTimeout(timer);
  }, [note]);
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
            {ROWS.map((row) => (
              <View key={row[0].name} style={s.row}>
                {row.map(({ name, logo }) => (
                  <Pressable
                    key={name}
                    accessibilityRole="button"
                    onPress={() => onMake(name)}
                    style={({ pressed }) => [
                      s.tile,
                      { backgroundColor: c.panel, opacity: pressed ? 0.7 : 1 },
                    ]}
                  >
                    <View
                      accessibilityElementsHidden
                      importantForAccessibility="no-hide-descendants"
                      style={s.logo}
                    >
                      <Svg width={40} height={40} viewBox="0 0 24 24">
                        <Path d={logo} fill={c.text} />
                      </Svg>
                    </View>
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      style={[s.name, { color: c.text }]}
                    >
                      {name}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ))}
          </View>
        </>
      ) : (
        <>
          {!!note && <Text style={{ color: c.muted }}>{note}</Text>}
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
              <Text style={[s.result, { color: c.muted }]}>
                {t('Bu aramayla eşleşen araç yok.')}
              </Text>
            )}
            {found.length > SHOWN && (
              <Text style={[s.result, { color: c.muted }]}>{t('Devamı için yazmayı sürdür.')}</Text>
            )}
          </View>
        </>
      )}
      <Link label={t('Aracımı bulamadım')} onPress={onManual} />
    </View>
  );
}

const s = StyleSheet.create({
  search: { fontSize: 17, padding: 14, borderRadius: 14, borderWidth: 1 },
  tiles: { gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, borderRadius: 18, paddingVertical: 14, paddingHorizontal: 6, gap: 8 },
  logo: { alignItems: 'center' },
  name: { textAlign: 'center', fontWeight: '600', fontSize: 14 },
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
