import { useSyncExternalStore } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { LocationProblem } from '../tracking/locationProblem';
import { currentLocationProblem, onLocationProblemChanged } from '../tracking/tracker';
import { openSettings } from '../popup/links';
import { useColors } from './colors';
import { t, type Text as Words } from '../i18n';

/** The words in quotes and after "Ayarlar" are the ones iOS shows in Turkish. */
const TEXT: Record<LocationProblem, Words> = {
  neverAsked: 'Konum izni verilmedi, yolculukların kaydedilmiyor.',
  servicesOff:
    'Konum Servisleri kapalı, yolculukların kaydedilmiyor. iPhone’da Ayarlar > Gizlilik ve Güvenlik > Konum Servisleri’ni aç.',
  refused: 'Konum izni kapalı, yolculukların kaydedilmiyor. Konum’u “Her Zaman” yap.',
  whileUsing:
    'Konum izni yalnızca uygulamayı kullanırken açık, yolculukların kaydedilmeyebilir. Konum’u “Her Zaman” yap.',
  reducedAccuracy: '“Kesin Konum” kapalı, yolculukların kaydedilmiyor. Konum’a girip aç.',
  motionOff:
    '“Hareket ve Fitness” kapalı, yolculukların geç kaydedilebilir ya da hiç kaydedilmeyebilir. Bu izni aç.',
};

/** Names what stops tracking and leads to where it is fixed. Plain until #17, and not dismissable. */
export function TrackingCard({ onAllow }: { onAllow: () => void }) {
  const c = useColors();
  const problem = useSyncExternalStore(onLocationProblemChanged, currentLocationProblem);
  if (!problem) return null;
  const [label, onPress] =
    problem === 'neverAsked'
      ? ([t('İzin ver'), onAllow] as const)
      : ([t('Ayarları aç'), openSettings] as const);
  return (
    <View style={[s.card, { backgroundColor: c.panel }]}>
      <Text style={[s.text, { color: c.text }]}>{t(TEXT[problem])}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={({ pressed }) => [
          s.button,
          { backgroundColor: c.accent, opacity: pressed ? 0.65 : 1 },
        ]}
      >
        <Text style={[s.strong, { color: c.onAccent }]}>{label}</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  card: { borderRadius: 20, padding: 14, gap: 12, marginTop: 12 },
  text: { fontSize: 15, lineHeight: 21 },
  strong: { fontSize: 15, lineHeight: 21, fontWeight: '600', textAlign: 'center' },
  button: {
    minHeight: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
});
