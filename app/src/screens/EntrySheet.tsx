import { useRef, useState } from 'react';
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
import { pumped, refused, saved, selected } from '../haptics';
import { useColors } from './colors';
import { LevelGauge } from './LevelGauge';
import { Icon } from './MainScreen';
import { rangeDisplay } from './main';
import { PullTank } from './PullTank';
import { fillTicks } from './tutorialExample';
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

/** As wide as its digits, so that the unit stands right after the number. */
const amountWidth = (text: string) =>
  [...text].reduce((width, sign) => width + (/\d/.test(sign) ? 39 : 18), 8);
/** The form's margin at the sides, which the tank reaches over. */
const SIDE = 22;
const litreText = (litres: number) => String(litres).replace('.', ',');

type Props = {
  kind: 'fill' | 'reading';
  initialValue?: number;
  history: readonly Reading[];
  capacity: number;
  /** The fuel in the tank now, for a new fill-up. The tank in the form starts there. */
  fuelNow?: { litres: number; rangeKm: number } | null;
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
  fuelNow,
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
  /** A finger pulls the fuel, so the form must not scroll. */
  const [pulling, setPulling] = useState(false);
  const litresNow = Math.min(fuelNow?.litres ?? 0, capacity);
  const litres = decimal(raw) || 0;
  /** How full the tank is with what went in. */
  const share = full ? 1 : Math.min(1, (litresNow + litres) / capacity);
  const range =
    fuelNow && fuelNow.litres > 0
      ? rangeDisplay((share * capacity * fuelNow.rangeKm) / fuelNow.litres).km
      : null;
  /** Where the last tick was felt. */
  const felt = useRef(share);
  function pull(to: number) {
    const before = felt.current;
    for (const tick of fillTicks(before, to)) pumped(tick);
    // Back down it ticks as often, but light.
    if (Math.ceil(to * 20) < Math.ceil(before * 20)) selected();
    felt.current = to;
    const added = Math.max(0, to * capacity - litresNow);
    // At full to a tenth, else half litres, which a finger can stop at.
    setRaw(litreText(to >= 1 ? Math.floor(added * 10) / 10 : Math.round(added * 2) / 2));
    setFull(to >= 1);
    setError('');
  }
  function submitLevel() {
    if (level === null) {
      refused();
      return setError('Önce yakıtı göstergedeki yere kadar çek.');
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
            hitSlop={{ top: 6, bottom: 6 }}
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
        <ScrollView
          scrollEnabled={!pulling}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: SIDE }}
        >
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={[s.title, { color: c.text }]}>
              {initialValue !== undefined
                ? 'Kaydı düzenle'
                : levelling
                  ? 'Depodaki seviye'
                  : fuel
                    ? 'Yakıt ekle'
                    : 'Km gir'}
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
          {levelling ? (
            <View style={{ marginTop: 16 }}>
              <LevelGauge
                title="Arabanın göstergesi neyi gösteriyor?"
                level={level}
                tankLitres={capacity}
                ground={c.bg}
                onHold={setPulling}
                onChange={(chosen) => {
                  setLevel(chosen);
                  setError('');
                }}
              />
            </View>
          ) : (
            <>
              <View style={s.amount}>
                {fuel && initialValue === undefined && (
                  <Text allowFontScaling={false} style={[s.input, { color: c.text }]}>
                    +
                  </Text>
                )}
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
                  {fuel ? 'L' : 'km'}
                </Text>
              </View>
              {fuel && (
                <>
                  <View style={{ marginHorizontal: -SIDE }}>
                    <PullTank
                      level={share}
                      before={litresNow / capacity}
                      onPull={pull}
                      onHold={(down) => {
                        if (down) felt.current = share;
                        setPulling(down);
                      }}
                      label="Alınan yakıt"
                      value={`${litreText(litres)} litre`}
                      onStep={(step) =>
                        pull(
                          Math.max(litresNow, Math.min(capacity, share * capacity + step * 0.5)) /
                            capacity,
                        )
                      }
                      ground={c.bg}
                    />
                  </View>
                  <View style={[s.row, s.status]}>
                    {litres === 0 ? (
                      <Text style={{ color: c.muted }}>Yakıtı sağa çek ya da litreyi yaz</Text>
                    ) : (
                      fuelNow && (
                        <>
                          <Text style={{ color: c.muted }}>%{Math.round(share * 100)} dolu</Text>
                          {range && (
                            <Text style={{ color: c.text, fontSize: 17, fontWeight: '600' }}>
                              ~{number(range)} km
                            </Text>
                          )}
                        </>
                      )
                    )}
                  </View>
                  <View style={[s.row, { minHeight: 48, justifyContent: 'space-between' }]}>
                    <Text style={{ color: c.text }}>Depo doldu mu?</Text>
                    {segments(
                      [
                        [true, 'Evet'],
                        [false, 'Hayır'],
                      ],
                      full,
                      setFull,
                    )}
                  </View>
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
              {fuel && saveLevel && (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setLevelling(true);
                    setError('');
                  }}
                  style={[s.row, { minHeight: 44, justifyContent: 'space-between' }]}
                >
                  <Text style={{ color: c.text }}>Depodaki seviye yanlış mı?</Text>
                  <Text style={{ color: c.accent }}>Düzelt</Text>
                </Pressable>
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
            <Text style={{ fontWeight: '600', color: c.onAccent }}>
              {fuel && !levelling && initialValue === undefined && litres > 0
                ? `${litreText(litres)} L ekle`
                : 'Kaydet'}
            </Text>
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
    paddingBottom: 40,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
  },
  amount: { flexDirection: 'row', alignItems: 'center', marginTop: 2, marginBottom: 12 },
  status: { minHeight: 44, justifyContent: 'space-between', gap: 12 },
  input: {
    fontSize: 60,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
    paddingHorizontal: 0,
  },
  unit: { fontSize: 24, fontWeight: '600', marginLeft: 4, marginTop: 20 },
  field: {
    fontSize: 17,
    fontWeight: '600',
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: 1,
    marginTop: 6,
  },
  segments: { flexDirection: 'row', borderRadius: 22, padding: 3 },
  choice: {
    minHeight: 38,
    minWidth: 64,
    borderRadius: 19,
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
