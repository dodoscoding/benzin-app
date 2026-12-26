import { useState } from 'react';
import { Button, SafeAreaView, ScrollView, StyleSheet, Text } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { startTracking } from '../tracking/tracker';
import { useColors } from './colors';
import { t } from '../i18n';

/**
 * Says why the app needs location before iOS asks. A plain stand-in until #17 restyles it.
 * "Devam" is what opens the iOS windows; nothing else may ask the driver first.
 */
export function LocationIntro({ onDone }: { onDone: () => void }) {
  const c = useColors();
  const [asking, setAsking] = useState(false);
  const allow = () => {
    setAsking(true);
    startTracking()
      // A refusal in iOS is a normal answer, so the driver goes on either way.
      .catch((error) => console.log('Tracking not started', error))
      .finally(onDone);
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style="auto" />
      <ScrollView contentContainerStyle={s.page}>
        <Text accessibilityRole="header" style={[s.title, { color: c.text }]}>
          {t('Yolculukların kendiliğinden kaydedilsin')}
        </Text>
        <Text style={[s.text, { color: c.text }]}>
          {t('Sen bir şeye basmadan yolculukların kaydedilir, menzil de ona göre güncellenir.')}
        </Text>
        <Text style={[s.text, { color: c.text }]}>
          {t('Bunun için konum iznini “Her Zaman” olarak vermen gerekiyor.')}
        </Text>
        <Text style={[s.text, { color: c.text }]}>{t('Konum kayıtların telefonunda kalır.')}</Text>
        <Button title={t('Devam')} onPress={allow} disabled={asking} />
        <Button title={t('Şimdi değil')} onPress={onDone} disabled={asking} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  page: { padding: 22, gap: 16 },
  title: { fontSize: 20, fontWeight: '600' },
  text: { fontSize: 17 },
});
