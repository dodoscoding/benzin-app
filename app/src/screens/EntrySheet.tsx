import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { refused, saved, selected } from '../haptics';
import { useColors } from './colors';
import { LevelGauge } from './LevelGauge';
import { Icon } from './MainScreen';
import { Ruler } from './Ruler';
import {
  dateFields,
  decimal,
  mask,
  MESSAGES,
  parseEntry,
  type Entry,
  type Fields,
  type Reading,
} from './entries';
import { number, date, clock } from './trips';

/** The litre ruler: half a litre from mark to mark, with a label every 5 litres. */
const PER_LITRE = 2;
const litreMark = (step: number) => String(step / PER_LITRE);
/** As wide as its digits, so that the number and its unit stand in the middle together. */
const amountWidth = (text: string) =>
  [...text].reduce((width, sign) => width + (/\d/.test(sign) ? 35 : 16), 14);
const litreText = (litres: number) => String(litres).replace('.', ',');

type Props = {
  kind: 'fill' | 'reading';
  initialValue?: number;
  history: readonly Reading[];
  capacity: number;
  /** The time to start with, instead of the moment of saving. */
  time?: number;
  /** Null shows a choice between full and partial, with nothing chosen. */
  full?: boolean | null;
  close: () => void;
  /** Returns why the entry was refused, or null when it was saved. */
  save: (entry: Entry) => keyof typeof MESSAGES | null;
  /** Saves the level on the car's gauge. With it the fuel form also offers to correct the level. */
  saveLevel?: (level: number) => boolean;
  /** Opens on the level instead of a fill-up. */
  levelFirst?: boolean;
};

/** The form for one entry. Another `time` or `full` starts it again. */
export function EntrySheet(props: Props) {
  return (
    <Modal transparent animationType="fade" onRequestClose={props.close}>
      {/* Only the form starts again: iOS drops a modal that opens while another one closes. */}
      <EntryForm key={`${props.time}/${props.full}`} {...props} />
    </Modal>
  );
}

function EntryForm({
  kind,
  history,
  capacity,
  time,
  initialValue,
  full: startFull = false,
  close,
  save,
  saveLevel,
  levelFirst = false,
}: Props) {
  const last = history.reduce<Reading | undefined>(
    (latest, r) => (!latest || r.time > latest.time ? r : latest),
    undefined,
  );
  const [fields, setFields] = useState<Fields | null>(
    time === undefined ? null : dateFields(new Date(time)),
  );
  const c = useColors(),
    fuel = kind === 'fill';
  const [raw, setRaw] = useState(
    initialValue === undefined ? '' : String(initialValue).replace('.', ','),
  );
  const [full, setFull] = useState(startFull);
  const [error, setError] = useState('');
  const [levelling, setLevelling] = useState(levelFirst && !!saveLevel);
  const [level, setLevel] = useState<number | null>(null);
  const label = fuel ? 'Alınan yakıt (L)' : 'Kilometre sayacı';
  function submitLevel() {
    if (level === null) {
      refused();
      return setError('Önce cetveli kaydırıp seviyeyi seç.');
    }
    try {
      if (saveLevel!(level)) {
        saved();
        return close();
      }
    } catch (e) {
      console.error('Level not saved', e);
    }
    refused();
    setError('Kaydedilemedi. Tekrar dene.');
  }
  function submit() {
    if (levelling) return submitLevel();
    const result = parseEntry(
      fuel
        ? { kind: 'fill', raw, full, fields, start: time, capacity }
        : { kind: 'reading', raw, history, fields, start: time },
      Date.now(),
    );
    if ('error' in result) {
      refused();
      return setError(result.error);
    }
    try {
      const problem = save(result.entry);
      if (problem) {
        refused();
        setError(MESSAGES[problem]);
      } else {
        saved();
        close();
      }
    } catch (e) {
      refused();
      console.error('Entry not saved', e);
      setError('Kaydedilemedi. Tekrar dene.');
    }
  }
  const steps = Math.floor(capacity * PER_LITRE);
  /** Two choices side by side, the chosen one filled. */
  const segments = (
    choices: [boolean, string][],
    chosen: boolean | null,
    choose: (choice: boolean) => void,
  ) => (
    <View accessibilityRole="radiogroup" style={[s.segments, { backgroundColor: c.bg }]}>
      {choices.map(([choice, name]) => {
        const checked = chosen === choice;
        return (
          <Pressable
            key={name}
            accessibilityRole="radio"
            accessibilityState={{ checked }}
            onPress={() => {
              if (!checked) selected();
              choose(choice);
              setError('');
            }}
            style={[s.choice, checked && { backgroundColor: c.accent }]}
          >
            <Text style={{ fontWeight: '600', color: checked ? c.onAccent : c.text }}>{name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#05090fb8' }}
    >
      <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close} />
      <View
        accessibilityViewIsModal
        onAccessibilityEscape={close}
        style={[s.sheet, { backgroundColor: c.panel }]}
      >
        <ScrollView keyboardShouldPersistTaps="handled">
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={[s.title, { color: c.text }]}>
              {initialValue !== undefined ? 'Kaydı düzenle' : fuel ? 'Yakıt' : 'Km gir'}
            </Text>
            <Pressable
              accessibilityLabel="Kapat"
              accessibilityRole="button"
              onPress={close}
              style={s.icon}
            >
              <Icon name="close" color={c.text} />
            </Pressable>
          </View>
          {!fuel && (
            <Text style={{ color: c.muted }}>
              {last
                ? 'Son kayıt ' +
                  number(last.km) +
                  ' km · ' +
                  date(last.time) +
                  ' ' +
                  clock(last.time)
                : 'Henüz kilometre kaydı yok.'}
            </Text>
          )}
          {fuel &&
            saveLevel &&
            segments(
              [
                [false, 'Yakıt aldım'],
                [true, 'Depodaki seviye'],
              ],
              levelling,
              setLevelling,
            )}
          {levelling ? (
            <View style={{ marginTop: 16 }}>
              <LevelGauge
                title="Arabanın göstergesi neyi gösteriyor?"
                level={level}
                tankLitres={capacity}
                ground={c.panel}
                onChange={(chosen) => {
                  setLevel(chosen);
                  setError('');
                }}
              />
            </View>
          ) : (
            <>
              <View style={s.amount}>
                <TextInput
                  accessibilityLabel={label}
                  value={raw}
                  onChangeText={(v) => {
                    setRaw(v);
                    setError('');
                  }}
                  placeholder="0"
                  placeholderTextColor={c.muted}
                  selectTextOnFocus
                  allowFontScaling={false}
                  keyboardType={fuel ? 'decimal-pad' : 'number-pad'}
                  style={[s.input, { color: c.text, width: amountWidth(raw || '0') }]}
                />
                <Text maxFontSizeMultiplier={1.2} style={[s.unit, { color: c.muted }]}>
                  {fuel ? 'litre' : 'km'}
                </Text>
              </View>
              {fuel && (
                <>
                  <Text style={[s.hint, { color: c.muted }]}>
                    Cetveli kaydır veya sayıya dokunup yaz
                  </Text>
                  <Ruler
                    step={Math.max(0, Math.min(steps, Math.round((decimal(raw) || 0) * PER_LITRE)))}
                    steps={steps}
                    gap={11}
                    long={5 * PER_LITRE}
                    label={litreMark}
                    ground={c.panel}
                    onStep={(step) => {
                      setRaw(litreText(step / PER_LITRE));
                      setError('');
                    }}
                  />
                  {segments(
                    [
                      [true, 'Depo doldu'],
                      [false, 'Kısmi alım'],
                    ],
                    full,
                    setFull,
                  )}
                </>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: !!fields }}
                onPress={() => {
                  setFields(fields ? null : dateFields(new Date(time ?? Date.now())));
                  setError('');
                }}
                style={[s.row, { minHeight: 44, marginTop: 6, justifyContent: 'space-between' }]}
              >
                <Text style={{ color: c.text }}>Tarih ve saat</Text>
                <Text style={{ color: c.accent }}>{fields ? 'Şimdiye dön' : 'Şimdi · Değiştir'}</Text>
              </Pressable>
              {fields && (
                <View style={[s.row, { gap: 12 }]}>
                  {(['day', 'hour'] as const).map((key) => {
                    const day = key === 'day';
                    const label = day ? 'Tarih' : 'Saat';
                    return (
                      <View key={key} style={{ flex: day ? 1.6 : 1 }}>
                        <Text style={{ color: c.muted }}>{label}</Text>
                        <TextInput
                          accessibilityLabel={label}
                          placeholder={day ? 'GG.AA.YYYY' : 'SS:DD'}
                          placeholderTextColor={c.muted}
                          keyboardType="number-pad"
                          value={fields[key]}
                          selectTextOnFocus
                          onChangeText={(text) => {
                            setFields({ ...fields, [key]: mask(text, day ? '.' : ':') });
                            setError('');
                          }}
                          style={[
                            s.field,
                            {
                              backgroundColor: c.bg,
                              color: c.text,
                              borderColor: c.muted,
                            },
                          ]}
                        />
                      </View>
                    );
                  })}
                </View>
              )}
            </>
          )}
          {!!error && (
            <Text accessibilityRole="alert" style={{ color: c.amber, marginTop: 8 }}>
              {error}
            </Text>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={submit}
            style={[s.save, { backgroundColor: c.accent }]}
          >
            <Text style={{ fontWeight: '600', color: c.onAccent }}>Kaydet</Text>
          </Pressable>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  title: { fontWeight: '600', fontSize: 20 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  sheet: {
    maxHeight: '90%',
    paddingTop: 16,
    paddingHorizontal: 22,
    paddingBottom: 40,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
  },
  amount: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', marginTop: 14 },
  input: {
    fontSize: 54,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
    textAlign: 'right',
  },
  unit: { fontSize: 20, fontWeight: '600', marginLeft: 8 },
  hint: { fontSize: 14, lineHeight: 20, textAlign: 'center', marginBottom: 14 },
  field: {
    fontSize: 17,
    fontWeight: '600',
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 6,
  },
  segments: { flexDirection: 'row', borderRadius: 24, padding: 4, marginTop: 12 },
  choice: {
    flex: 1,
    minHeight: 44,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  save: {
    marginTop: 18,
    borderRadius: 26,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
