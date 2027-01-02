import { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import app from '../../app.json';
import { CarAccounts } from '../carLink/CarAccounts';
import { CAR_ACCOUNTS } from '../carLink/reading';
import { ObdCard } from '../obd/ObdCard';
import { bindings, cars, fleet } from '../db/fleet';
import { onlyPaired, setOnlyPaired } from '../tracking/onlyPaired';
import { TyresPage } from '../weather/TyresPage';
import { MapCredit } from '../stations/MapCredit';
import { useColors } from './colors';
import { shareExport } from '../export/exportFile';
import { askingToDelete, selected } from '../haptics';
import { privacyPolicyUrl } from '../privacy';
import {
  APPEARANCE_NAMES,
  APPEARANCES,
  chooseAppearance,
  savedAppearance,
} from './appearance';
import {
  chooseTripLook,
  savedTripLook,
  TRIP_LOOK_NAMES,
  TRIP_LOOKS,
} from './tripLook';
import { openPage, openSettings } from '../popup/links';
import { nothingToShare, notShared, startedAgain } from '../popup/results';
import { chooseLanguage, LANGUAGES, savedLanguage } from '../i18n/choice';
import { TrackingLogPage } from './TrackingLogPage';
import { Back, Group, Row, s } from './rows';
import { t } from '../i18n';

function share(withLocations: boolean) {
  startedAgain();
  shareExport(withLocations)
    .then((result) => {
      if (result === 'noCar') nothingToShare();
    })
    .catch((e) => {
      console.error('History not shared', e);
      notShared();
    });
}

function warnAboutLocations() {
  Alert.alert(
    t('Dosyada konumların var'),
    t('Bu dosya, evin ve iş yerin dahil nerelere gittiğini gösterir.'),
    [
      { text: t('Vazgeç'), style: 'cancel' },
      { text: t('Paylaş'), onPress: () => share(true) },
    ],
  );
}

/** Asked every time, so that locations never leave the phone because of an earlier choice. */
function chooseWhatToShare() {
  Alert.alert(t('Verileri paylaş'), t('Gittiğin yerler de dosyaya eklensin mi?'), [
    { text: t('Konumsuz paylaş'), onPress: () => share(false) },
    { text: t('Konumlarla paylaş'), onPress: warnAboutLocations },
    { text: t('Vazgeç'), style: 'cancel' },
  ]);
}

function confirmDeletion(onDelete: () => void) {
  askingToDelete();
  Alert.alert(
    t('Tüm veriler silinsin mi?'),
    t(
      'Araçların, yolculukların, konum kayıtların, yakıt ve km girişlerin, istasyon soruları ve bildirimleri silinir. Takip durur. Bu işlem geri alınamaz.',
    ),
    [
      { text: t('Vazgeç'), style: 'cancel' },
      { text: t('Sil'), style: 'destructive', onPress: onDelete },
    ],
  );
}

/** Starts afresh for another car: its tyres must neither show up nor be saved for this one. */
function ActiveCarTyres() {
  const car = fleet().active;
  return <TyresPage key={car} carId={car} />;
}

/** Whether trips in a car that isn't the driver's own are kept, and which cars would be missed. */
function OnlyPairedRow() {
  const c = useColors();
  const [only, setOnly] = useState(onlyPaired);
  const paired = bindings();
  const missed = cars().filter(({ id }) => !paired.some(({ carId }) => carId === id));
  const warns = only && missed.length > 0;
  return (
    <View style={s.row}>
      <View style={{ flex: 1 }}>
        <Text style={[s.label, { color: c.text }]}>{t('Yalnız eşleşen araçlarım')}</Text>
        <Text style={[s.state, { color: warns ? c.amber : c.muted }]}>
          {warns
            ? t('Eşleştirilmedi, yolculukları kaydedilmez: {cars}', {
                cars: missed.map(({ name }) => name).join(', '),
              })
            : only
              ? t('Başka araçtaki yolculuklar kaydedilmez')
              : t('Her araçtaki yolculuk kaydedilir')}
        </Text>
      </View>
      <Switch
        accessibilityLabel={t('Yalnız eşleşen araçlarım')}
        value={only}
        onValueChange={(on) => {
          setOnlyPaired(on);
          setOnly(on);
        }}
        trackColor={{ true: c.accent }}
      />
    </View>
  );
}

/** The optional extras. Each has a page of its own, so that the list stays short. */
const extras = {
  weather: { label: 'Lastik basıncı ve hava', page: <ActiveCarTyres /> },
  obd: { label: 'OBD-II adaptörü', page: <ObdCard /> },
  log: { label: 'Takip günlüğü', page: <TrackingLogPage /> },
} as const;
/** These have pages of their own inside. */
const accounts = {
  account: 'Yakıt ve lastik verisi',
  developer: 'Geliştirici: tüm markalar',
} as const;

/** All choices in view, the chosen one filled. 'auto' has the longest name, so it is wider. */
function Choices<Choice extends string>({
  choices,
  names,
  saved,
  onChoose,
}: {
  choices: readonly Choice[];
  names: Record<Choice, string>;
  saved: () => Choice;
  onChoose: (choice: Choice) => void;
}) {
  const c = useColors();
  const [chosen, choose] = useState(saved);
  return (
    <View style={own.choices}>
      {choices.map((choice) => {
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
              onChoose(choice);
            }}
            style={[
              own.choice,
              { flexGrow: choice === 'auto' ? 1.7 : 1 },
              checked && { backgroundColor: c.accent },
            ]}
          >
            <Text style={[own.choiceText, { color: checked ? c.onAccent : c.text }]}>
              {names[choice]}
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
  const [extra, open] = useState<keyof typeof extras | keyof typeof accounts>();
  if (extra === 'account' || extra === 'developer')
    return <CarAccounts all={extra === 'developer'} back={() => open(undefined)} />;
  if (extra)
    return (
      <ScrollView
        key={extra}
        style={{ backgroundColor: c.bg }}
        contentContainerStyle={s.page}
        automaticallyAdjustKeyboardInsets
        onAccessibilityEscape={() => open(undefined)}
      >
        <Back label={t('Ayarlar')} onPress={() => open(undefined)} />
        {extras[extra].page}
      </ScrollView>
    );
  const state = busy
    ? t('Güncelleniyor…')
    : tracking === 'off'
      ? t('Kapalı, sürüşlerin kaydedilmiyor')
      : tracking === 'limited'
        ? t('Konum izni sınırlı')
        : tracking === 'on'
          ? t('Açık')
          : t('Durum kontrol ediliyor…');
  return (
    <ScrollView
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={s.page}
      onAccessibilityEscape={back}
    >
      <Text accessibilityRole="header" style={[s.title, { color: c.text }]}>
        {t('Ayarlar')}
      </Text>
      <Group title={t('Araç')}>
        <Row first label={t('Araç bilgileri ve fotoğrafı')} onPress={edit} />
        <Row label={t(extras.weather.label)} onPress={() => open('weather')} />
      </Group>
      <Group title={t('Görünüm')}>
        <Choices
          choices={APPEARANCES}
          names={{
            auto: t(APPEARANCE_NAMES.auto),
            light: t(APPEARANCE_NAMES.light),
            dark: t(APPEARANCE_NAMES.dark),
          }}
          saved={savedAppearance}
          onChoose={chooseAppearance}
        />
      </Group>
      <Group title={t('Yolculuk kartları')}>
        <Choices
          choices={TRIP_LOOKS}
          names={{
            colour: t(TRIP_LOOK_NAMES.colour),
            satellite: t(TRIP_LOOK_NAMES.satellite),
          }}
          saved={savedTripLook}
          onChoose={chooseTripLook}
        />
      </Group>
      <Group title={t('Dil')}>
        <Choices
          choices={LANGUAGES}
          // Each language in its own words, so that it is found whatever the app's language is.
          names={{ auto: t('Telefonla aynı'), tr: 'Türkçe', en: 'English' }}
          saved={savedLanguage}
          onChoose={chooseLanguage}
        />
      </Group>
      <Group
        title={t('Yolculuk takibi')}
        note={t(
          'Sürüşlerini kaydetmek için arka planda konum kullanılır. Kesintisiz takip için konum iznini “Her Zaman” yap.',
        )}
      >
        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Text style={[s.label, { color: c.text }]}>{t('Otomatik takip')}</Text>
            <Text style={[s.state, { color: tracking === 'limited' ? c.amber : c.muted }]}>
              {state}
            </Text>
          </View>
          <Switch
            accessibilityLabel={t('Otomatik takip')}
            value={tracking === 'on' || tracking === 'limited'}
            disabled={busy || !tracking}
            onValueChange={toggle}
            trackColor={{ true: c.accent }}
          />
        </View>
        <OnlyPairedRow />
        {!!error && (
          <Text accessibilityRole="alert" style={[own.error, { color: c.amber }]}>
            {error}
          </Text>
        )}
        <Row
          label={t('iPhone izinleri')}
          onPress={openSettings}
        />
        <Row label={t(extras.log.label)} onPress={() => open('log')} />
      </Group>
      <Group title={t('Yakıtı araçtan oku')} note={t('İsteğe bağlı. Her araç bu bilgiyi vermez.')}>
        <Row first label={t(extras.obd.label)} onPress={() => open('obd')} />
        {CAR_ACCOUNTS && <Row label={t(accounts.account)} onPress={() => open('account')} />}
        {CAR_ACCOUNTS && <Row label={t(accounts.developer)} onPress={() => open('developer')} />}
      </Group>
      <Group title={t('Verilerim')} note={t('Kayıtların telefonunda durur.')}>
        <Row first label={t('Verileri paylaş')} onPress={chooseWhatToShare} opens={false} />
        <Row
          label={t('Gizlilik politikası')}
          onPress={() => openPage(privacyPolicyUrl())}
        />
        <Row
          label={t('Tüm verileri sil')}
          onPress={() => confirmDeletion(onDelete)}
          color={c.red}
          opens={false}
        />
      </Group>
      <Group title={t('Yardım')}>
        <Row first label={t('Nasıl çalışır?')} onPress={onHelp} />
        {__DEV__ && <Row label={t('Geliştirici araçları')} onPress={diagnostics} />}
      </Group>
      <View style={own.legal}>
        <Text style={[own.small, { color: c.muted }]}>
          {app.expo.name} {app.expo.version}
        </Text>
        <Text style={[own.small, { color: c.muted }]}>
          © 2026 {app.expo.name}. {t('Tüm hakları saklıdır.')}
        </Text>
        <MapCredit />
      </View>
    </ScrollView>
  );
}

const own = StyleSheet.create({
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
