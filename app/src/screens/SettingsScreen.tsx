import { type ReactNode, useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import app from '../../app.json';
import { CAR_ACCOUNTS, CarLinkCard } from '../carLink/CarLinkCard';
import { ObdCard } from '../obd/ObdCard';
import { WeatherCard } from '../weather/WeatherCard';
import { MapCredit } from '../stations/MapCredit';
import { useColors } from './colors';
import type { DeletionResult } from '../deleteAllData';
import { shareExport } from '../export/exportFile';
import { askingToDelete, selected } from '../haptics';
import {
  APPEARANCE_NAMES,
  APPEARANCES,
  chooseAppearance,
  savedAppearance,
} from './appearance';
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

/** The optional extras. Each has a page of its own, so that the list stays short. */
const extras = {
  weather: { label: 'Lastik ve hava', page: <WeatherCard /> },
  obd: { label: 'OBD-II adaptörü', page: <ObdCard /> },
  account: { label: 'BMW ve Volvo hesabı', page: <CarLinkCard /> },
};

/** Rows that belong together, with an explanation below them where one is needed. */
function Group({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={{ gap: 7 }}>
      <Text accessibilityRole="header" style={[s.groupTitle, { color: c.muted }]}>
        {title}
      </Text>
      <View style={[s.group, { backgroundColor: c.panel }]}>{children}</View>
      {note && <Text style={[s.note, { color: c.muted }]}>{note}</Text>}
    </View>
  );
}

function Row({
  label,
  onPress,
  first,
  color,
  opens = true,
}: {
  label: string;
  onPress: () => void;
  first?: boolean;
  color?: string;
  /** Whether it leads to another page, which the arrow says. */
  opens?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        s.row,
        !first && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line },
        { opacity: pressed ? 0.55 : 1 },
      ]}
    >
      <Text style={[s.label, { color: color ?? c.text }]}>{label}</Text>
      {opens && <Text style={[s.label, s.arrow, { color: c.muted }]}>›</Text>}
    </Pressable>
  );
}

/** Light, dark or as the phone: all three in view, the chosen one filled. */
function AppearanceChoices() {
  const c = useColors();
  const [chosen, choose] = useState(savedAppearance);
  return (
    <View style={s.choices}>
      {APPEARANCES.map((choice) => {
        const checked = choice === chosen;
        return (
          <Pressable
            key={choice}
            accessibilityRole="radio"
            accessibilityState={{ checked }}
            onPress={() => {
              if (checked) return;
              selected();
              choose(choice);
              chooseAppearance(choice);
            }}
            style={[
              s.choice,
              { flexGrow: choice === 'auto' ? 1.7 : 1 },
              checked && { backgroundColor: c.accent },
            ]}
          >
            <Text style={[s.choiceText, { color: checked ? c.onAccent : c.text }]}>
              {APPEARANCE_NAMES[choice]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function SettingsScreen({
  back,
  edit,
  tracking,
  busy,
  error,
  toggle,
  diagnostics,
  onHelp,
  onDelete,
}: {
  back: () => void;
  edit: () => void;
  tracking: 'on' | 'limited' | 'off' | undefined;
  busy: boolean;
  error: string;
  toggle: () => void;
  diagnostics: () => void;
  /** Opens the tutorial. */
  onHelp: () => void;
  /** Deletes all data. The driver has confirmed it. */
  onDelete: () => void;
}) {
  const c = useColors();
  const [extra, open] = useState<keyof typeof extras>();
  if (extra)
    return (
      <ScrollView
        key={extra}
        style={{ backgroundColor: c.bg }}
        contentContainerStyle={s.page}
        automaticallyAdjustKeyboardInsets
        onAccessibilityEscape={() => open(undefined)}
      >
        <Pressable accessibilityRole="button" onPress={() => open(undefined)} style={s.back}>
          <Text style={[s.label, { color: c.accent, fontWeight: '600' }]}>‹ Ayarlar</Text>
        </Pressable>
        {extras[extra].page}
      </ScrollView>
    );
  const state = busy
    ? 'Güncelleniyor…'
    : tracking === 'off'
      ? 'Kapalı, sürüşlerin kaydedilmiyor'
      : tracking === 'limited'
        ? 'Konum izni sınırlı'
        : tracking === 'on'
          ? 'Açık'
          : 'Durum kontrol ediliyor…';
  return (
    <ScrollView
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={s.page}
      onAccessibilityEscape={back}
    >
      <Text accessibilityRole="header" style={[s.title, { color: c.text }]}>
        Ayarlar
      </Text>
      <Group title="Araç">
        <Row first label="Araç bilgileri ve fotoğrafı" onPress={edit} />
        <Row label={extras.weather.label} onPress={() => open('weather')} />
      </Group>
      <Group title="Görünüm">
        <AppearanceChoices />
      </Group>
      <Group
        title="Yolculuk takibi"
        note="Sürüşlerini kaydetmek için arka planda konum kullanılır. Kesintisiz takip için konum iznini “Her Zaman” yap."
      >
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={[s.label, { color: c.text }]}>Otomatik takip</Text>
            <Text style={[s.state, { color: tracking === 'limited' ? c.amber : c.muted }]}>
              {state}
            </Text>
          </View>
          <Switch
            accessibilityLabel="Otomatik takip"
            value={tracking === 'on' || tracking === 'limited'}
            disabled={busy || !tracking}
            onValueChange={toggle}
            trackColor={{ true: c.accent }}
          />
        </View>
        {!!error && (
          <Text accessibilityRole="alert" style={[s.error, { color: c.amber }]}>
            {error}
          </Text>
        )}
        <Row
          label="iPhone izinleri"
          onPress={() =>
            void Linking.openSettings().catch(() => Alert.alert('Ayarlar açılamadı'))
          }
        />
      </Group>
      <Group title="Yakıtı araçtan oku" note="İsteğe bağlı. Her araç bu bilgiyi vermez.">
        <Row first label={extras.obd.label} onPress={() => open('obd')} />
        {CAR_ACCOUNTS && <Row label={extras.account.label} onPress={() => open('account')} />}
      </Group>
      <Group title="Verilerim" note="Kayıtların telefonunda durur.">
        <Row first label="Verileri paylaş" onPress={chooseWhatToShare} opens={false} />
        <Row
          label="Tüm verileri sil"
          onPress={() => confirmDeletion(onDelete)}
          color={c.red}
          opens={false}
        />
      </Group>
      <Group title="Yardım">
        <Row first label="Nasıl çalışır?" onPress={onHelp} />
        {__DEV__ && <Row label="Geliştirici araçları" onPress={diagnostics} />}
      </Group>
      <View style={s.legal}>
        <Text style={[s.small, { color: c.muted }]}>
          {app.expo.name} {app.expo.version}
        </Text>
        <Text style={[s.small, { color: c.muted }]}>
          © 2026 {app.expo.name}. Tüm hakları saklıdır.
        </Text>
        <MapCredit />
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { paddingHorizontal: 22, paddingTop: 12, paddingBottom: 24, gap: 22 },
  title: { fontSize: 26, lineHeight: 44, fontWeight: '700', marginBottom: -10 },
  back: { minHeight: 44, justifyContent: 'center', marginBottom: -12 },
  groupTitle: { fontSize: 14, lineHeight: 20, fontWeight: '600', marginLeft: 16 },
  group: { borderRadius: 18, paddingHorizontal: 16 },
  note: { fontSize: 13, lineHeight: 18, marginHorizontal: 16 },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  label: { fontSize: 16, lineHeight: 22, flexShrink: 1 },
  arrow: { marginLeft: 'auto' },
  state: { fontSize: 13, lineHeight: 18 },
  error: { fontSize: 14, lineHeight: 20, paddingBottom: 12 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginHorizontal: -12, padding: 4 },
  choice: {
    minHeight: 44,
    borderRadius: 14,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  choiceText: { fontSize: 15, lineHeight: 20, fontWeight: '600' },
  legal: { alignItems: 'center', gap: 2 },
  small: { fontSize: 12, lineHeight: 18, textAlign: 'center' },
});
