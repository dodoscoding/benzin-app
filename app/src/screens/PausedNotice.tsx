import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useColors } from './colors';
import { t } from '../i18n';

/** Under the range while the driver has switched tracking off, so it isn't taken for up to date. */
export function PausedNotice({ onResume }: { onResume: () => void }) {
  const c = useColors();
  return (
    <View style={s.notice}>
      <Text style={[s.text, { color: c.amber }]}>
        {t('Takip kapalı, yeni yolculuklar menzile yansımıyor.')}
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={onResume}
        style={({ pressed }) => [
          s.button,
          { backgroundColor: c.panel, opacity: pressed ? 0.65 : 1 },
        ]}
      >
        <Text style={[s.strong, { color: c.text }]}>{t('Takibi aç')}</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  notice: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 10 },
  text: { flex: 1, fontSize: 13, lineHeight: 20 },
  strong: { fontSize: 15, lineHeight: 21, fontWeight: '600' },
  button: {
    minHeight: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
});
