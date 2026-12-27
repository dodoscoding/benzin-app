import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { pumped, refused, selected } from '../haptics';
import { PopupHost } from '../popup/PopupHost';
import { entrySaved, levelSaved, notSaved } from '../popup/results';
import { useRetry } from '../popup/useRetry';
import { useColors } from './colors';
import { LEVEL_STEPS } from './level';
import { LevelGauge } from './LevelGauge';
import {
  amountScale,
  digits,
  ENTRY_SIZE,
  HINT_SIZE,
  hintScale,
  UNIT_SIZE,
} from './entrySize';
import { Icon } from './MainScreen';
import { PullTank } from './PullTank';
import { tankPercent } from './fuelPage';
import { fillTicks } from './tutorialExample';
import {
  dateFields,
  decimal,
  draftTime,
  hasDraft,
  isFull,
  mask,
  MESSAGES,
  parseEntry,
  pulledLitres,
  type Entry,
  type Fill,
  type Fields,
  type Reading,
} from './entries';
import { number, date, clock } from './trips';
import { decimalSign, percentText, t } from '../i18n';

const TANK_SIZE = 44;
/** The sheet's padding left and right. */
const SIDES = 22;
/** How far the text in the tank grows, as its height is fixed. */
const TANK_TEXT = 1.3;
const currentTime = () => Date.now();
/** Nothing entered is an empty field, not a zero. */
const litreText = (litres: number) => (litres ? decimalSign(litres) : '');

type Props = {
  /** A level is only edited here. A new one is entered from the fill form. */
  kind: 'fill' | 'reading' | 'level';
  initialValue?: number;
  history: readonly Reading[];
  capacity: number;
  /** The fuel in the tank now, for a new fill-up. The tank in the form starts there. */
  fuelNow?: { litres: number } | null;
  /** The fuel and range once a new fill-up is saved. Without it no range is shown. */
  preview?: (fillUp: Fill, levelBefore?: number) => { litres: number; rangeKm: number } | null;
  /** The litres the estimate had at an earlier moment, for a level read off the gauge then. */
  litresAt?: (time: number) => number | null;
  /** The time to start with, instead of the moment of saving. */
  time?: number;
  /** Null shows a choice between full and partial, with nothing chosen. */
  full?: boolean | null;
  close: () => void;
  /**
   * Returns why the entry was refused, or null when it was saved. `levelBefore` is a level
   * corrected while a new fill-up was typed.
   */
  save: (entry: Entry, levelBefore?: number) => keyof typeof MESSAGES | null;
  /** Saves the level on the car's gauge. With it the fuel form also offers to correct the level. */
  saveLevel?: (level: number, time: number) => boolean;
  /** Opens on the level instead of a fill-up. */
  levelFirst?: boolean;
  /** Deletes the entry being edited. It asks first. */
  remove?: () => void;
};

/** The form for one entry. Another kind, value, `time` or `full` starts it again. */
export function EntrySheet(props: Props) {
  return (
    <Modal transparent animationType="fade" onRequestClose={props.close}>
      {/* Only the form starts again: iOS drops a modal that opens while another one closes. */}
      <EntryForm
        key={`${props.kind}/${props.initialValue}/${props.time}/${props.full}`}
        {...props}
      />
      <PopupHost />
    </Modal>
  );
}

function EntryForm({
  kind,
  history,
  capacity,
  fuelNow,
  preview,
  litresAt,
  time,
  initialValue,
  full: startFull = false,
  close,
  save,
  saveLevel,
  levelFirst = false,
  remove,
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
  const { width, fontScale } = useWindowDimensions();
  const tankText = Math.min(fontScale, TANK_TEXT);
  const [raw, setRaw] = useState(initialValue === undefined ? '' : decimalSign(initialValue));
  const [chosenFull, setFull] = useState(startFull);
  /** The end of the tank said that it is full, not the driver. */
  const [pulledFull, setPulledFull] = useState(false);
  const [error, setError] = useState('');
  const [levelling, setLevelling] = useState(levelFirst && !!saveLevel);
  /** A level on the gauge's steps. */
  const onSteps = (inTank: number | null) =>
    inTank === null
      ? null
      : Math.round(Math.min(1, inTank / capacity) * LEVEL_STEPS) / LEVEL_STEPS;
  const [level, setLevel] = useState(
    kind === 'level' ? (initialValue ?? null) : onSteps(fuelNow?.litres ?? null),
  );
  /** A level corrected for the purchase being typed. It is saved together with it. */
  const [levelBefore, setLevelBefore] = useState<number | null>(null);
  const label = fuel ? t('Alınan yakıt (L)') : t('Kilometre sayacı');
  /** A finger pulls the fuel, so the form must not scroll. */
  const [pulling, setPulling] = useState(false);
  /** The fuel the purchase is added to. */
  const litresNow =
    levelBefore === null ? Math.min(fuelNow?.litres ?? 0, capacity) : levelBefore * capacity;
  const levelKnown = levelBefore !== null || !!fuelNow;
  // While a decimal is typed, "12," is still 12.
  const entered = raw.trim().replace(/[.,]$/, '');
  const litres = decimal(entered) || 0;
  const filled = (litresNow + litres) / capacity;
  const full = isFull(chosenFull, pulledFull, litres, filled);
  /** How full the tank is with what went in. */
  const share = full ? 1 : Math.min(1, filled);
  // The estimate is worked out after the finger's own update.
  const typed = useDeferredValue(entered);
  const typedFull = useDeferredValue(full);
  const after = useMemo(() => {
    const result = parseEntry(
      { kind: 'fill', raw: typed, full: !!typedFull, fields, start: time, capacity },
      currentTime(),
    );
    // Nothing for an amount or a time that would be refused.
    return 'entry' in result && preview
      ? preview(result.entry as Fill, levelBefore ?? undefined)
      : null;
  }, [typed, typedFull, fields, time, capacity, preview, levelBefore]);
  /** Where the last tick was felt. */
  const felt = useRef(share);
  function pull(to: number) {
    const before = felt.current;
    for (const tick of fillTicks(before, to)) pumped(tick);
    // Back down it ticks as often, but light.
    if (Math.ceil(to * 20) < Math.ceil(before * 20)) selected();
    felt.current = to;
    setRaw(litreText(pulledLitres(to, capacity, litresNow)));
    setPulledFull(to >= 1);
    // A question about full or partial stays open until it is answered.
    if (to >= 1 || full) setFull(to >= 1);
    setError('');
  }
  function chooseFull(choice: boolean) {
    setPulledFull(false);
    setFull(choice);
    setError('');
  }
  /** A purchase typed before going to the level. It is kept: leaving the level goes back to it. */
  const purchase =
    !levelFirst &&
    (levelBefore !== null || hasDraft({ raw, full: chosenFull, startFull, fields }));
  const draft = levelling && purchase;
  /** A purchase with its own date is corrected against the estimate of that moment. */
  const ownTime = purchase && fields ? draftTime(fields, time, currentTime()) : undefined;
  const estimated = useMemo(() => {
    if (ownTime === undefined) return fuelNow?.litres ?? null;
    return ownTime === null ? null : (litresAt?.(ownTime) ?? null);
  }, [ownTime, fuelNow, litresAt]);
  /** Where the "x% → y%" line starts. The corrected level isn't the estimate now of a backdated one. */
  const from =
    levelBefore !== null && (!fields || !fuelNow) ? levelBefore : (fuelNow?.litres ?? 0) / capacity;
  function leaveLevel() {
    setLevelling(false);
    setError('');
  }
  const dismiss = draft ? leaveLevel : close;
  const retrying = useRetry<'entry' | 'level'>();
  function submitLevel() {
    if (level === null) {
      refused();
      return setError(t('Önce yakıtı göstergedeki yere kadar çek.'));
    }
    if (draft) {
      // Saved with the purchase, as its date may still change.
      setLevelBefore(level);
      selected();
      return leaveLevel();
    }
    try {
      if (saveLevel!(level, currentTime())) {
        levelSaved();
        return dismiss();
      }
    } catch (e) {
      console.error('Level not saved', e);
    }
    notSaved(retrying.button('level'));
  }
  function submit() {
    if (levelling) submitLevel();
    else submitEntry();
  }
  function submitEntry() {
    const result = parseEntry(
      fuel
        ? { kind: 'fill', raw: entered, full, fields, start: time, capacity }
        : kind === 'level'
          ? { kind, level, fields, start: time }
          : { kind, raw, history, fields, start: time },
      currentTime(),
    );
    if ('error' in result) {
      refused();
      return setError(result.error);
    }
    try {
      const problem = save(result.entry, levelBefore ?? undefined);
      if (problem) {
        refused();
        setError(t(MESSAGES[problem]));
      } else {
        entrySaved(result.entry);
        close();
      }
    } catch (e) {
      console.error('Entry not saved', e);
      notSaved(retrying.button('entry'));
    }
  }
  useEffect(() =>
    retrying.keep((what) => {
      // With the level correction open over it, the purchase goes with the last confirmed level.
      if (what === 'entry') return submitEntry();
      if (!levelling || draft) return false;
      submitLevel();
    }),
  );
  /** What is in the tank with it. Unknown for an old entry, or while the level is unknown. */
  const total = levelKnown ? decimalSign(Math.round(share * capacity * 10) / 10) : '';
  const hint = fuel ? t('Kaç litre aldın?') : t('Kilometreyi yaz');
  /** Nothing is entered yet: a question stands there instead of a zero. */
  const empty = raw === '';
  const unit = fuel ? 'L' : 'km';
  const plus = fuel && !empty && initialValue === undefined;
  // Sized here and not by React Native, so that a long amount still fits.
  const grown = empty
    ? hintScale(hint, fontScale, width - 2 * SIDES)
    : amountScale({ raw, unit, plus, fontScale, width: width - 2 * SIDES });
  const size = ENTRY_SIZE * grown;
  const amount = (
    <View style={[s.row, s.entry]}>
      {plus && (
        <Text allowFontScaling={false} style={[s.input, { fontSize: size, color: c.accent }]}>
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
        placeholder={hint}
        placeholderTextColor={c.muted}
        selectTextOnFocus
        allowFontScaling={false}
        keyboardType={fuel ? 'decimal-pad' : 'number-pad'}
        style={[
          s.input,
          { color: c.text },
          empty
            ? [s.question, { fontSize: HINT_SIZE * grown }]
            : { fontSize: size, width: digits(raw, size) },
        ]}
      />
      {!empty && (
        <Text
          allowFontScaling={false}
          style={[
            s.entryUnit,
            { color: c.muted, fontSize: UNIT_SIZE * grown, marginTop: 16 * grown },
          ]}
        >
          {unit}
        </Text>
      )}
    </View>
  );
  const gauge = (title: string) => (
    <View style={{ marginTop: 16 }}>
      <LevelGauge
        title={title}
        clearable={false}
        level={level}
        tankLitres={capacity}
        onHold={setPulling}
        onChange={(chosen) => {
          setLevel(chosen);
          setError('');
        }}
      />
    </View>
  );
  return (
    <KeyboardAvoidingView
      behavior="padding"
      style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#05090fb8' }}
    >
      <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={dismiss} />
      <View
        accessibilityViewIsModal
        onAccessibilityEscape={dismiss}
        style={[s.sheet, { backgroundColor: c.bg, borderColor: c.line }]}
      >
        <ScrollView scrollEnabled={!pulling} keyboardShouldPersistTaps="handled">
          <View style={[s.row, { justifyContent: 'space-between' }]}>
            <Text style={[s.title, { color: c.text }]}>
              {initialValue !== undefined
                ? t('Kaydı düzenle')
                : levelling
                  ? t('Depodaki seviye')
                  : fuel
                    ? t('Yakıt ekle')
                    : t('Km gir')}
            </Text>
            <Pressable
              accessibilityLabel={t('Kapat')}
              accessibilityRole="button"
              onPress={dismiss}
              style={s.icon}
            >
              <Icon name="close" color={c.text} />
            </Pressable>
          </View>
          {kind === 'reading' && (
            <Text style={{ color: c.muted }}>
              {last
                ? t('Son kayıt {km} km · {when}', {
                    km: number(last.km),
                    when: date(last.time) + ' ' + clock(last.time),
                  })
                : t('Henüz kilometre kaydı yok.')}
            </Text>
          )}
          {levelling ? (
            <>
              {gauge(
                draft
                  ? t('Yakıt almadan önce gösterge neyi gösteriyordu?')
                  : t('Arabanın göstergesi neyi gösteriyor?'),
              )}
              {estimated !== null && (
                <Text style={{ color: c.muted, marginTop: 4 }}>
                  {t('Tahmin: {percent}', {
                    percent: percentText(tankPercent(estimated, capacity)),
                  })}
                </Text>
              )}
            </>
          ) : (
            <>
              {kind === 'level' ? gauge(t('Arabanın göstergesi neyi gösteriyor?')) : amount}
              {fuel && (
                <>
                  <View style={{ marginTop: 4 }}>
                    <PullTank
                      amount={
                        total !== '' && (
                          <Text maxFontSizeMultiplier={TANK_TEXT} style={[s.input, s.total]}>
                            {total}
                            <Text style={s.unit}> L</Text>
                          </Text>
                        )
                      }
                      amountWidth={
                        total === '' ? 0 : digits(total, TANK_SIZE * tankText) + 26 * tankText
                      }
                      level={share}
                      before={litresNow / capacity}
                      onPull={pull}
                      onHold={(down) => {
                        if (down) felt.current = share;
                        setPulling(down);
                      }}
                      label={t('Alınan yakıt')}
                      value={
                        full && litres === 0
                          ? t('Depo dolu, litre girilmedi')
                          : t('{litres} litre eklendi, depoda {total}', {
                              litres: litreText(litres) || 0,
                              total: total || t('bilinmiyor'),
                            })
                      }
                      onStep={(step) =>
                        pull(
                          Math.max(litresNow, Math.min(capacity, share * capacity + step * 0.5)) /
                            capacity,
                        )
                      }
                    />
                  </View>
                  <View style={[s.row, s.status]}>
                    {litres === 0 ? (
                      <Text style={{ color: c.muted, flexShrink: 1 }}>
                        {full
                          ? t('Pompada yazan litreyi gir.')
                          : t('Yakıtı sağa çek ya da litreyi yaz')}
                      </Text>
                    ) : (
                      levelKnown && (
                        <>
                          <Text style={{ color: c.muted, fontSize: 15 }}>
                            {percentText(Math.round(from * 100))} →{' '}
                            <Text style={[s.strong, { color: c.text }]}>
                              {percentText(Math.round((after ? after.litres / capacity : share) * 100))}
                            </Text>
                          </Text>
                          {after && (
                            <Text style={{ color: c.muted, fontSize: 15 }}>
                              <Text style={[s.strong, { color: c.text }]}>
                                ~{number(after.rangeKm)} km
                              </Text>{' '}
                              {t('menzil')}
                            </Text>
                          )}
                        </>
                      )
                    )}
                  </View>
                  <View style={[s.row, s.wrap, { minHeight: 48 }]}>
                    <Text style={{ color: c.text }}>{t('Depo doldu mu?')}</Text>
                    <Segments
                      choices={[
                        [true, t('Evet')],
                        [false, t('Hayır')],
                      ]}
                      chosen={full}
                      choose={chooseFull}
                    />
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
                style={[s.row, s.wrap, { minHeight: 44, marginTop: 6 }]}
              >
                <Text style={{ color: c.text }}>{t('Tarih ve saat')}</Text>
                <Text style={{ color: c.accent }}>
                  {fields ? t('Şimdiye dön') : t('Şimdi · Değiştir')}
                </Text>
              </Pressable>
              {fields && (
                <View style={[s.row, s.wrap]}>
                  {(['day', 'hour'] as const).map((key) => {
                    const day = key === 'day';
                    const label = day ? t('Tarih') : t('Saat');
                    return (
                      <View
                        key={key}
                        // Under each other once the text is too large for one row.
                        style={{
                          flexGrow: day ? 1.6 : 1,
                          flexShrink: 1,
                          flexBasis: (day ? 120 : 70) * fontScale,
                        }}
                      >
                        <Text style={{ color: c.muted }}>{label}</Text>
                        <TextInput
                          accessibilityLabel={label}
                          placeholder={day ? t('GG.AA.YYYY') : t('SS:DD')}
                          placeholderTextColor={c.muted}
                          keyboardType="number-pad"
                          value={fields[key]}
                          maxFontSizeMultiplier={2}
                          selectTextOnFocus
                          onChangeText={(text) => {
                            setFields({ ...fields, [key]: mask(text, day ? '.' : ':') });
                            setError('');
                          }}
                          style={[
                            s.field,
                            {
                              backgroundColor: c.panel,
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
                    setLevel(levelBefore ?? onSteps(estimated));
                    setLevelling(true);
                    setError('');
                  }}
                  style={[s.row, s.wrap, { minHeight: 44 }]}
                >
                  <Text style={{ color: c.text }}>{t('Depodaki seviye yanlış mı?')}</Text>
                  <Text style={{ color: c.accent }}>{t('Düzelt')}</Text>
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
            style={[s.save, { backgroundColor: c.text }]}
          >
            <Text style={{ fontSize: 17, fontWeight: '600', color: c.bg }}>
              {fuel && !levelling && initialValue === undefined && litres > 0
                ? t('{litres} L ekle', { litres: litreText(litres) })
                : draft
                  ? t('Yakıta dön')
                  : t('Kaydet')}
            </Text>
          </Pressable>
          {remove && (
            <Pressable accessibilityRole="button" onPress={remove} style={s.remove}>
              <Text style={{ color: c.amber, fontSize: 16, fontWeight: '600' }}>
                {t('Kaydı sil')}
              </Text>
            </Pressable>
          )}
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

/** Two choices side by side, the chosen one filled. */
function Segments({
  choices,
  chosen,
  choose,
}: {
  choices: [boolean, string][];
  chosen: boolean | null;
  choose: (choice: boolean) => void;
}) {
  const c = useColors();
  return (
    <View accessibilityRole="radiogroup" style={[s.segments, { backgroundColor: c.panel }]}>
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
            }}
            style={[s.choice, checked && { backgroundColor: c.accent }]}
          >
            <Text style={{ fontWeight: '600', color: checked ? c.onAccent : c.text }}>{name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  title: { fontWeight: '600', fontSize: 20, flexShrink: 1 },
  wrap: { flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  sheet: {
    maxHeight: '90%',
    paddingTop: 16,
    paddingHorizontal: SIDES,
    paddingBottom: 40,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: 34,
    borderTopRightRadius: 34,
  },
  entry: { justifyContent: 'center', minHeight: 64, marginVertical: 8 },
  question: { letterSpacing: 0, textAlign: 'center', flex: 1, minHeight: 64 },
  entryUnit: { fontWeight: '600' },
  total: { color: '#fff', fontSize: TANK_SIZE },
  unit: { color: '#c3d6f0', fontSize: 18, letterSpacing: 0 },
  strong: { fontWeight: '600' },
  status: { minHeight: 44, flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 12 },
  input: {
    fontWeight: '600',
    letterSpacing: -1,
    fontVariant: ['tabular-nums'],
    paddingVertical: 0,
    paddingHorizontal: 0,
  },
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
  remove: { minHeight: 44, marginTop: 8, alignItems: 'center', justifyContent: 'center' },
  save: {
    marginTop: 18,
    borderRadius: 26,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
