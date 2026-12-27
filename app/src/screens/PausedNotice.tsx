import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useColors } from './colors';
import { t } from '../i18n';

/** Under the range while the driver has switched tracking off, so it isn't taken for up to date. */
export function PausedNotice({ onResume }: { onResume: () => void }) {
  const c = useColors();
  const { fontScale } = useWindowDimensions();
  return (
    <View style={s.notice}>
      {/* The button goes under the text once large text leaves too little beside it. */}
      <Text style={[s.text, { color: c.amber, flexBasis: 180 * fontScale }]}>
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
  notice: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12, paddingTop: 10 },
  // Takes nearly all of a shared row, and leaves the button the whole of its own.
  text: { flexGrow: 99, flexShrink: 1, fontSize: 13, lineHeight: 20 },
  strong: { fontSize: 15, lineHeight: 21, fontWeight: '600' },
  button: {
    flexGrow: 1,
    minHeight: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
});
