import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { refused, saved } from '../haptics';
import { useColors } from './colors';
import { selected } from '../haptics';
import { Icon } from './MainScreen';
import {
  dateFields,
  mask,
  MESSAGES,
  parseEntry,
  type Entry,
  type Fields,
  type Reading,
} from './entries';
import { number, date, clock } from './trips';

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
  const label = fuel ? 'Alınan yakıt (L)' : 'Kilometre sayacı';
  function submit() {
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
              {initialValue !== undefined ? 'Kaydı düzenle' : fuel ? 'Yakıt ekle' : 'Km gir'}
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
          <Text style={{ color: c.text, marginTop: 12 }}>{label}</Text>
          <TextInput
            accessibilityLabel={label}
            value={raw}
            onChangeText={(v) => {
              setRaw(v);
              setError('');
            }}
            keyboardType={fuel ? 'decimal-pad' : 'number-pad'}
            style={[s.input, { backgroundColor: c.bg, color: c.text, borderColor: c.muted }]}
          />
          {fuel && startFull === null && (
            <View accessibilityRole="radiogroup" style={[s.row, { gap: 8, marginTop: 12 }]}>
              {([true, false] as const).map((choice) => {
                const chosen = full === choice;
                return (
                  <Pressable
                    key={String(choice)}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: chosen }}
                    onPress={() => {
                      if (!chosen) selected();
                      setFull(choice);
                      setError('');
                    }}
                    style={[s.choice, { backgroundColor: chosen ? c.accent : c.bg }]}
                  >
                    <Text style={{ fontWeight: '600', color: chosen ? c.onAccent : c.text }}>
                      {choice ? 'Depo doldu' : 'Kısmi alım'}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
          {fuel && startFull !== null && (
            <View style={[s.row, { gap: 8, marginTop: 12 }]}>
              <Switch
                accessibilityLabel="Depoyu doldurdum"
                value={full ?? false}
                onValueChange={setFull}
              />
              <Text style={{ color: c.text }}>Depoyu doldurdum</Text>
            </View>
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
                        s.input,
                        {
                          fontSize: 17,
                          paddingHorizontal: 10,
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
  input: {
    fontSize: 26,
    fontWeight: '600',
    paddingVertical: 11,
    paddingHorizontal: 15,
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 6,
  },
  choice: {
    flex: 1,
    minHeight: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  save: {
    marginTop: 18,
    borderRadius: 26,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
