import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { distanceText } from '../driverMap/around';
import { t } from '../i18n';
import { useColors } from '../screens/colors';
import { Icon } from '../screens/MainScreen';
import { pressed, Txt } from '../screens/tripParts';
import { seenBy, type Report, type ReportKind } from './reports';
import { reportName } from './watch';

/** The same in both themes, with white on it. */
export const POLICE = '#d42a35';
const ON_POLICE = '#ffffff';
export const reportIcon = (kind: ReportKind) => (kind === 'check' ? 'police' : 'meter');

const seenText = (report: Report) => t('{n} sürücü gördü', { n: seenBy(report) });
const minutesAgo = (at: number, now: number) => {
  const n = Math.floor((now - at) / 60_000);
  return n < 1 ? t('az önce') : t('{n} dk önce', { n });
};

function Choice({
  label,
  onPress,
  main = false,
}: {
  label: string;
  onPress: () => void;
  main?: boolean;
}) {
  const c = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={(p) => [s.choice, { backgroundColor: main ? c.accent : c.bg }, pressed(p)]}
    >
      <Txt kind="button" color={main ? c.onAccent : c.text} style={s.center}>
        {label}
      </Txt>
    </Pressable>
  );
}

function Sheet({ title, text, children }: { title: string; text?: string; children: ReactNode }) {
  const c = useColors();
  return (
    <View style={[s.sheet, { backgroundColor: c.panel }]}>
      <Txt kind="heading" color={c.text} accessibilityRole="header">
        {title}
      </Txt>
      {!!text && (
        <Txt kind="small" color={c.muted}>
          {text}
        </Txt>
      )}
      <View style={s.choices}>{children}</View>
    </View>
  );
}

/** Asked once, before anything is read or sent. */
export function ReportsQuestion({ answer }: { answer: (wanted: boolean) => void }) {
  return (
    <Sheet
      title={t('Çevirme ve hız kontrolleri')}
      text={t(
        'Sürücüler gördüklerini işaretler, yaklaşınca haber alırsın. İşaretlediğin yer ve saat herkese görünür, senin işaretlediğin görünmez. Liste Google Firebase’den alınır, konumun bunun için gönderilmez.',
      )}
    >
      <Choice label={t('Şimdi değil')} onPress={() => answer(false)} />
      <Choice main label={t('Aç')} onPress={() => answer(true)} />
    </Sheet>
  );
}

/** After the one tap: it is sent as a checkpoint by itself. */
export function DraftSheet({
  choose,
  takeBack,
}: {
  choose: (kind: ReportKind) => void;
  takeBack: () => void;
}) {
  return (
    <Sheet title={t('Ne gördün?')} text={t('Seçmezsen birazdan çevirme olarak gönderilir.')}>
      <Choice main label={t('Çevirme')} onPress={() => choose('check')} />
      <Choice label={t('Hız kontrolü')} onPress={() => choose('speed')} />
      <Choice label={t('Geri al')} onPress={takeBack} />
    </Sheet>
  );
}

/** A mark that was tapped, or the one that was just passed. */
export function ReportSheet({
  report,
  now,
  km,
  passed = false,
  vote,
}: {
  report: Report;
  now: number;
  km: number | null;
  passed?: boolean;
  vote: (there: boolean) => void;
}) {
  const about = [minutesAgo(report.at, now), seenText(report), km !== null && distanceText(km)];
  return (
    <Sheet
      title={passed ? t('Hâlâ orada mı?') : reportName(report.kind)}
      text={passed ? reportName(report.kind) : about.filter(Boolean).join(' · ')}
    >
      <Choice label={passed ? t('Yok') : t('Artık yok')} onPress={() => vote(false)} />
      <Choice main label={passed ? t('Evet') : t('Hâlâ orada')} onPress={() => vote(true)} />
    </Sheet>
  );
}

/** The one that comes, over the map while driving. */
export function AheadCard({ report, km }: { report: Report; km: number }) {
  return (
    <View accessible accessibilityRole="alert" style={s.ahead}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <LinearGradient id="ahead" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={POLICE} />
            <Stop offset="1" stopColor="#a8163a" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#ahead)" />
      </Svg>
      <View style={s.flex}>
        <Txt kind="heading" color={ON_POLICE} style={s.distance} maxFontSizeMultiplier={1.2}>
          {distanceText(km)}
        </Txt>
        <Txt color={ON_POLICE} maxFontSizeMultiplier={1.3}>
          {reportName(report.kind)}, {seenText(report)}
        </Txt>
      </View>
      <Icon name={reportIcon(report.kind)} color={ON_POLICE} size={46} />
    </View>
  );
}

/** Round over the map, or wide with its text while driving. */
export function PoliceButton({ onPress, shape }: { onPress: () => void; shape: 'round' | 'wide' }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('Polis gördüm')}
      accessibilityHint={t('Bulunduğun yeri işaretler')}
      onPress={onPress}
      style={(p) => [s.police, s[shape], pressed(p)]}
    >
      <Icon name="police" color={ON_POLICE} size={shape === 'round' ? 28 : 25} weight={2} />
      {shape === 'wide' && (
        <Txt kind="button" color={ON_POLICE} numberOfLines={1} maxFontSizeMultiplier={1.2}>
          {t('Polis gördüm')}
        </Txt>
      )}
    </Pressable>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  center: { textAlign: 'center' },
  sheet: { marginHorizontal: 10, borderRadius: 36, padding: 20, gap: 10 },
  choices: { flexDirection: 'row', gap: 8, marginTop: 4 },
  choice: {
    flex: 1,
    minHeight: 52,
    borderRadius: 26,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ahead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 26,
    paddingHorizontal: 22,
    paddingVertical: 16,
    overflow: 'hidden',
    backgroundColor: POLICE,
  },
  distance: { fontSize: 42, lineHeight: 48, fontVariant: ['tabular-nums'] },
  police: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    backgroundColor: POLICE,
  },
  round: {
    width: 62,
    height: 62,
    borderRadius: 31,
    borderWidth: 3,
    borderColor: ON_POLICE,
    shadowColor: POLICE,
    shadowOpacity: 0.5,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 4 },
  },
  wide: { minHeight: 58, borderRadius: 29, paddingHorizontal: 12 },
});
