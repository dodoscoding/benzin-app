import { Alert, Linking, Pressable, SafeAreaView, ScrollView, Text, View } from 'react-native';
import { CarLinkCard } from '../carLink/CarLinkCard';
import { ObdCard } from '../obd/ObdCard';
import { WeatherCard } from '../weather/WeatherCard';
import { MapCredit } from '../stations/MapCredit';
import { useColors } from './colors';
import type { DeletionResult } from '../deleteAllData';
import { shareExport } from '../export/exportFile';
import { askingToDelete } from '../haptics';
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
  askingToDelete();
  Alert.alert(
    'Tüm veriler silinsin mi?',
    'Araçların, yolculukların, konum kayıtların, yakıt ve km girişlerin, istasyon soruları ve bildirimleri silinir. Takip durur. Bu işlem geri alınamaz.',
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

export function SettingsScreen({
  back,
  edit,
  tracking,
  busy,
  error,
  toggle,
  diagnostics,
  onDelete,
}: {
  back: () => void;
  edit: () => void;
  tracking: 'on' | 'limited' | 'off' | undefined;
  busy: boolean;
  error: string;
  toggle: () => void;
  diagnostics: () => void;
  /** Deletes all data. The driver has confirmed it. */
  onDelete: () => void;
}) {
  const c = useColors();
  const action = (label: string, onPress: () => void, disabled = false, color = c.accent) => (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      accessibilityState={{ disabled }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48,
        justifyContent: 'center',
        opacity: pressed || disabled ? 0.55 : 1,
      })}
    >
      <Text style={{ fontWeight: '600', fontSize: 16, color }}>{label}</Text>
    </Pressable>
  );
  const card = { backgroundColor: c.panel, padding: 16, borderRadius: 18, gap: 6 };
  const title = { color: c.text, fontSize: 18, fontWeight: '600' as const };
  const detail = { color: c.muted, fontSize: 15, lineHeight: 21 };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} onAccessibilityEscape={back}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 22, gap: 16, paddingBottom: 24 }}>
        {action('‹  Ana ekran', back)}
        <Text accessibilityRole="header" style={{ color: c.text, fontSize: 26, fontWeight: '700' }}>
          Ayarlar
        </Text>
        <View style={card}>
          <Text style={title}>Aracım</Text>
          <Text style={detail}>
            Depo kapasitesini, ortalama tüketimi ve göstergedeki yakıt seviyesini güncelle.
          </Text>
          {action('Araç bilgileri ve garaj  ›', edit)}
        </View>
        <View style={card}>
          <Text style={title}>Otomatik yolculuk takibi</Text>
          <Text style={{ color: tracking === 'limited' ? c.amber : c.text }}>
            {busy
              ? 'Güncelleniyor…'
              : tracking === 'off'
                ? 'Kapalı'
                : tracking === 'limited'
                  ? 'Konum izni sınırlı'
                  : tracking === 'on'
                    ? 'Açık'
                    : 'Durum kontrol ediliyor…'}
          </Text>
          <Text style={detail}>
            Takip açıkken sürüşlerini kaydetmek için arka planda konum kullanılır. Kesintisiz takip
            için konum iznini “Her Zaman” olarak ayarla. Takip kapalıyken kilometreyi elle
            girebilirsin.
          </Text>
          {action(
            tracking === 'off' ? 'Takibi başlat' : 'Takibi durdur',
            toggle,
            busy || !tracking,
          )}
          {!!error && (
            <Text accessibilityRole="alert" style={{ color: c.amber }}>
              {error}
            </Text>
          )}
          {action(
            'iPhone izinlerini aç  ›',
            () => void Linking.openSettings().catch(() => Alert.alert('Ayarlar açılamadı')),
          )}
        </View>
        <CarLinkCard />
        <ObdCard />
        <WeatherCard />
        <View style={card}>
          <Text style={title}>Verilerim</Text>
          <Text style={detail}>
            Kayıtların telefonunda durur. Dosya olarak paylaşabilir veya hepsini silebilirsin.
          </Text>
          {action('Verileri paylaş', chooseWhatToShare)}
          {action('Tüm verileri sil', () => confirmDeletion(onDelete), false, '#d70015')}
        </View>
        {__DEV__ && action('Geliştirici araçları', diagnostics)}
        <MapCredit />
      </ScrollView>
    </SafeAreaView>
  );
}
