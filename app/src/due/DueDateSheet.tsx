import { DateTimePicker } from '@expo/ui/community/datetime-picker';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PopupHost } from '../popup/PopupHost';
import { toneColors, useColors, useDark } from '../screens/colors';
import { Icon } from '../screens/MainScreen';
import {
  daysLeft,
  fromDay,
  KIND_ICONS,
  KIND_NAMES,
  LEADS,
  leftText,
  toDay,
  toneOf,
  type DueDate,
  type Kind,
  type Tone,
} from './due';
import { locale, t } from '../i18n';

/** The icon of a kind, on a faint tint of its date's colour. */
export function KindIcon({ kind, tone }: { kind: Kind; tone?: Tone }) {
  const c = useColors();
  const { color } = toneColors(c, tone);
  return (
    // 1c is 11 % of the colour.
    <View style={[s.icon, { backgroundColor: color + '1c' }]}>
      <Icon name={KIND_ICONS[kind]} color={tone === 'far' ? c.muted : color} size={22} />
    </View>
  );
}

/** Where one date is entered, changed or renewed. Nothing is stored before "Kaydet". */
export function DueDateSheet({
  due,
  carName,
  renewing,
  now,
  change,
  save,
  remove,
  close,
}: {
  /** The date as it stands in the form. */
  due: DueDate;
  carName: string;
  renewing: boolean;
  now: number;
  change: (due: DueDate) => void;
  save: () => void;
  /** Only for a date that is saved already. */
  remove?: () => void;
  close: () => void;
}) {
  const c = useColors();
  const dark = useDark();
  const kind = t(KIND_NAMES[due.kind]);
  const left = leftText(daysLeft(due.day, now));
  const tone = toneOf(due, now);
  return (
    <Modal transparent animationType="fade" onRequestClose={close}>
      <View style={s.dim}>
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close} />
        <View
          accessibilityViewIsModal
          onAccessibilityEscape={close}
          style={[s.sheet, { backgroundColor: c.bg, borderColor: c.line }]}
        >
          <ScrollView contentContainerStyle={s.content}>
            <View style={s.header}>
              <KindIcon kind={due.kind} />
              <View style={s.flex}>
                <Text accessibilityRole="header" style={[s.title, { color: c.text }]}>
                  {renewing ? t('Yeni son gün') : t('{kind} son günü', { kind })}
                </Text>
                <Text style={[s.car, { color: c.muted }]}>
                  {renewing ? `${kind} · ${carName}` : carName}
                </Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('Vazgeç')}
                onPress={close}
                style={({ pressed }) => [
                  s.close,
                  { backgroundColor: c.panel, opacity: pressed ? 0.55 : 1 },
                ]}
              >
                <Icon name="close" color={c.muted} />
              </Pressable>
            </View>
            <View style={[s.box, { backgroundColor: c.panel }]}>
              <DateTimePicker
                value={fromDay(due.day)}
                mode="date"
                display="inline"
                locale={locale()}
                accentColor={c.accent}
                themeVariant={dark ? 'dark' : 'light'}
                onValueChange={(_, picked) => change({ ...due, day: toDay(picked) })}
                style={s.picker}
              />
              <Text
                style={[
                  s.live,
                  { color: tone === 'far' ? c.muted : toneColors(c, tone).color },
                ]}
              >
                {left.charAt(0).toLocaleUpperCase(locale()) + left.slice(1)}
              </Text>
            </View>
            <Text style={[s.lead, { color: c.text }]}>{t('İlk hatırlatma')}</Text>
            <View style={[s.segments, { backgroundColor: c.panel }]}>
              {LEADS.map((days) => {
                const selected = due.daysBefore === days;
                return (
                  <Pressable
                    key={days}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => change({ ...due, daysBefore: days })}
                    style={[s.segment, selected && { backgroundColor: c.accent }]}
                  >
                    <Text style={[s.segmentText, { color: selected ? c.onAccent : c.text }]}>
                      {t('{n} gün önce', { n: days })}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={[s.note, { color: c.muted }]}>
              {t('Bir gün önce, son gün ve süre bittikten sonra da hatırlatırız.')}
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={save}
              style={({ pressed }) => [
                s.save,
                { backgroundColor: c.accent, opacity: pressed ? 0.65 : 1 },
              ]}
            >
              <Text style={[s.saveText, { color: c.onAccent }]}>{t('Kaydet')}</Text>
            </Pressable>
            {remove && (
              <Pressable accessibilityRole="button" onPress={remove} style={s.remove}>
                <Text style={[s.removeText, { color: c.red }]}>{t('Tarihi sil')}</Text>
              </Pressable>
            )}
          </ScrollView>
        </View>
      </View>
      <PopupHost />
    </Modal>
  );
}

const s = StyleSheet.create({
  flex: { flex: 1 },
  icon: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dim: { flex: 1, justifyContent: 'flex-end', backgroundColor: '#05090fb8' },
  sheet: {
    maxHeight: '92%',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
  },
  content: { paddingTop: 18, paddingHorizontal: 20, paddingBottom: 34 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 20, fontWeight: '700' },
  car: { fontSize: 15 },
  close: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  box: { borderRadius: 24, marginTop: 16, paddingVertical: 10, paddingHorizontal: 10 },
  picker: { alignSelf: 'stretch' },
  live: { fontSize: 15, fontWeight: '600', textAlign: 'center', marginTop: 6 },
  lead: { fontSize: 16, fontWeight: '600', marginTop: 18 },
  segments: { flexDirection: 'row', borderRadius: 25, padding: 3, marginVertical: 8 },
  segment: {
    flex: 1,
    minHeight: 44,
    borderRadius: 22,
    paddingHorizontal: 4,
    paddingVertical: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: { fontWeight: '600', textAlign: 'center' },
  note: { fontSize: 13, lineHeight: 18 },
  save: {
    marginTop: 18,
    minHeight: 54,
    borderRadius: 27,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveText: { fontSize: 17, fontWeight: '600' },
  remove: { minHeight: 44, marginTop: 8, alignItems: 'center', justifyContent: 'center' },
  removeText: { fontSize: 15, fontWeight: '600' },
});
