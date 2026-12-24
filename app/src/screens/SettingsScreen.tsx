import { Alert, Button, SafeAreaView, ScrollView, StyleSheet, Text } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import type { DeletionResult } from '../deleteAllData';
import { shareExport } from '../export/exportFile';
import { useColors } from './colors';
import { MESSAGES } from './entries';

function share(withLocations: boolean) {
  shareExport(withLocations)
    .then((result) => {
      if (result === 'noCar') Alert.alert('Paylaşılacak veri yok', MESSAGES.noCar);
    })
    .catch((e) => {
      console.error('History not shared', e);
      Alert.alert('Veriler paylaşılamadı', 'Tekrar dene.');
    });
}

function warnAboutLocations() {
  Alert.alert(
    'Dosyada konumların var',
    'Bu dosya, evin ve iş yerin dahil nerelere gittiğini gösterir.',
    [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Paylaş', onPress: () => share(true) },
    ],
  );
}

/** Asked every time, so that locations never leave the phone because of an earlier choice. */
function chooseWhatToShare() {
  Alert.alert('Verileri paylaş', 'Gittiğin yerler de dosyaya eklensin mi?', [
    { text: 'Konumsuz paylaş', onPress: () => share(false) },
    { text: 'Konumlarla paylaş', onPress: warnAboutLocations },
    { text: 'Vazgeç', style: 'cancel' },
  ]);
}

function confirmDeletion(onDelete: () => void) {
  Alert.alert(
    'Tüm veriler silinsin mi?',
    'Aracın, yolculukların, konum kayıtların, yakıt ve km girişlerin, istasyon soruları ve bildirimleri silinir. Takip durur. Bu işlem geri alınamaz.',
    [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Sil', style: 'destructive', onPress: onDelete },
    ],
  );
}

/** Says that deleting didn't finish. */
export function reportDeletion(result: Exclude<DeletionResult, 'deleted'>) {
  if (result === 'incomplete') {
    Alert.alert('Silme tamamlanmadı', 'Bazı veriler telefonda kalmış olabilir. Tekrar dene.');
  } else {
    Alert.alert('Hiçbir şey silinmedi', 'Takip durdurulamadı. Tekrar dene.');
  }
}

/** The "Ayarlar" page. A plain stand-in until the final settings screen (#17) replaces it. */
export function SettingsScreen({
  onDelete,
  onExit,
}: {
  /** Deletes all data. The driver has confirmed it. */
  onDelete: () => void;
  onExit: () => void;
}) {
  const c = useColors();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style="auto" />
      <ScrollView contentContainerStyle={s.page}>
        <Text accessibilityRole="header" style={[s.title, { color: c.text }]}>
          Ayarlar
        </Text>
        <Button title="Verileri paylaş" onPress={chooseWhatToShare} />
        <Button title="Tüm verileri sil" color="#d70015" onPress={() => confirmDeletion(onDelete)} />
        <Button title="Geri" onPress={onExit} />
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  page: { padding: 22, gap: 16 },
  title: { fontSize: 20, fontWeight: '600' },
});
