import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useColors } from './colors';
import { Icon } from './MainScreen';
import { t } from '../i18n';

const TABS = [
  { key: 'main', label: 'Ana ekran', icon: 'car' },
  { key: 'trips', label: 'Yolculuklar', icon: 'route' },
  { key: 'map', label: 'Harita', icon: 'map' },
  { key: 'fleet', label: 'Araçlarım', icon: 'garage' },
  { key: 'settings', label: 'Ayarlar', icon: 'settings' },
] as const;
export type Tab = (typeof TABS)[number]['key'];

/** The app's five main pages, always within reach of the thumb. */
export function TabBar({
  current,
  onChange,
  available = TABS.map(({ key }) => key),
}: {
  current: Tab;
  onChange: (tab: Tab) => void;
  /** The previews have no garage and no settings. */
  available?: readonly Tab[];
}) {
  const c = useColors();
  return (
    <View
      accessibilityRole="tablist"
      style={[s.bar, { backgroundColor: c.bg, borderTopColor: c.line }]}
    >
      {/* Also behind the home indicator, where the page under it would show through. */}
      <View style={[s.below, { backgroundColor: c.bg }]} />
      {TABS.filter(({ key }) => available.includes(key)).map(({ key, label, icon }) => {
        const chosen = key === current;
        const color = chosen ? c.accent : c.muted;
        return (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityLabel={t(label)}
            accessibilityState={{ selected: chosen }}
            onPress={() => {
              if (!chosen) onChange(key);
            }}
            style={({ pressed }) => [s.tab, { opacity: pressed ? 0.6 : 1 }]}
          >
            <Icon name={icon} color={color} size={24} />
            <Text
              numberOfLines={1}
              // The bar can't grow with the text, as a system tab bar can't either.
              maxFontSizeMultiplier={1.3}
              style={[s.label, { color }]}
            >
              {t(label)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  bar: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 6 },
  below: { position: 'absolute', left: 0, right: 0, top: '100%', height: 60 },
  tab: { flex: 1, minHeight: 52, alignItems: 'center', justifyContent: 'center', gap: 2 },
  label: { fontSize: 11, lineHeight: 14, fontWeight: '600' },
});
