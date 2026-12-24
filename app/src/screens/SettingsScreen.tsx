import { Alert, Linking, Pressable, SafeAreaView, ScrollView, Text, View } from 'react-native';
import { MapCredit } from '../stations/MapCredit';
import { useColors } from './colors';

export function SettingsScreen({
  back,
  edit,
  tracking,
  busy,
  error,
  toggle,
  diagnostics,
}: {
  back: () => void;
  edit: () => void;
  tracking: 'on' | 'limited' | 'off' | undefined;
  busy: boolean;
  error: string;
  toggle: () => void;
  diagnostics: () => void;
}) {
  const c = useColors();
  const action = (label: string, onPress: () => void, disabled = false) => (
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
      <Text style={{ fontWeight: '600', fontSize: 16, color: c.accent }}>{label}</Text>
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
        {__DEV__ && action('Geliştirici araçları', diagnostics)}
        <MapCredit />
      </ScrollView>
    </SafeAreaView>
  );
}
