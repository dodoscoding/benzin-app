import {
  type ComponentRef,
  useEffect,
  useLayoutEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import {
  AccessibilityInfo,
  Alert,
  Animated,
  FlatList,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { addCar, saveCarAndLevel } from '../db/history';
import { fleet, removedCars, restoreCar } from '../db/fleet';
import { saveFinish, storePhoto } from '../garage/GarageScreen';
import { refused, selected } from '../haptics';
import { carChanged, carSaved, levelNotSavedWithCar, notSaved } from '../popup/results';
import { useRetry } from '../popup/useRetry';
import { CAR_MESSAGES, typedCar } from '../screens/carFields';
import { useColors, useDark } from '../screens/colors';
import { useReducedMotion } from '../screens/useReducedMotion';
import { anyPicture, enginesOf, pictureFor, sameCar, searchModels, type Engine } from './carFinder';
import { EngineChoices, EngineRow, filtered, type Filters } from './EngineStep';
import { LastStep } from './LastStep';
import { LookStep } from './LookStep';
import { ModelStep } from './ModelStep';
import {
  answers,
  changesChoice,
  emptySetup,
  rangeKm,
  readyToSave,
  setupReducer,
  type Action,
  type Setup,
} from './setup';
import { saveSetup, type SaveStorage } from './saveSetup';
import { Stage } from './Stage';
import { GLOW, NEUTRAL, toneOf } from './tone';
import { Link } from './ui';
import { Wash } from './Wash';
import { YearStep } from './YearStep';
import { t } from '../i18n';

const STEPS = [1, 2, 3, 4, 5];

const STORAGE: SaveStorage = {
  activeCar: () => fleet().active,
  addCar,
  saveCarAndLevel,
  saveFinish,
  storePhoto,
};

/** Where the tank size and the consumption on the last step came from. */
function fuelNote({ manual, engine, model = '' }: Setup) {
  if (manual) return t('Ruhsatta veya araç kitapçığında yazar.');
  if (engine === 'none') return t('Bu modelin yakıt bilgisi listede yok. İkisini elle gir.');
  if (engine === 'unknown')
    return t('Modelin tipik değerleri, tahmini. Uygulama gerçek tüketimini sürdükçe öğrenir.');
  const same = sameCar(model);
  return same
    ? t('{model} verisinden dolduruldu.', { model: same })
    : t('Listeden dolduruldu, değiştirebilirsin.');
}

/** The first car, and every car added later: one question per screen. */
export function SetupScreen({
  onSaved,
  onExit,
  onTyped,
  adding = false,
  covered = false,
}: {
  adding?: boolean;
  /** Something still lies over the screen. */
  covered?: boolean;
  /** `restored` says that a removed car was brought back instead of a new one saved. */
  onSaved: (restored?: boolean) => void;
  /** Leaves setup from its first step. Without it there is nowhere to go back to. */
  onExit?: () => void;
  /** Says whether something was typed or chosen, which a tap on the widget must not lose. */
  onTyped?: (typed: boolean) => void;
}) {
  const c = useColors();
  const dark = useDark();
  const window = useWindowDimensions();
  const reduced = useReducedMotion();
  const [state, dispatch] = useReducer(setupReducer, emptySetup);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  /** A finger is setting the fuel level, so the page must not scroll. */
  const [dragging, setDragging] = useState(false);
  const [owner] = useState(() => fleet().active);
  const { step, manual, model, year, engine, older, color, level } = state;
  const fields = answers(state);

  const picture = useMemo(() => {
    if (manual || !model) return {};
    // Until the year is known, any photo of the model shows that it is the right one.
    if (!year) return { use: anyPicture(model) };
    return pictureFor(model, year, typeof engine === 'object' ? engine.label : undefined);
  }, [manual, model, year, engine]);
  const photo = picture.use ?? (older ? picture.older?.id : undefined);
  const finish = photo ? { id: photo, color } : undefined;
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const drawn = !photo || failedPhoto === photo;
  /** A photo has been shown. Before that its paint would flash by when it can't be loaded. */
  const [painted, setPainted] = useState(false);
  const found = useMemo(() => searchModels(query), [query]);
  const tone = toneOf(
    { step, found: found.models.map((m) => m.name), model: manual ? undefined : model, colour: painted && !drawn ? color : undefined },
    step === 1 ? c.accent : NEUTRAL,
  );

  const engines = useMemo(
    () => (step === 3 && model && year ? enginesOf(model, year) : []),
    [step, model, year],
  );
  // The filters belong to the list they were set on.
  const list = model + ' ' + year;
  const [chosenFilters, setChosenFilters] = useState<{ list: string; filters: Filters }>();
  const filters = chosenFilters?.list === list ? chosenFilters.filters : [];
  const shown = filtered(engines, filters);

  useEffect(() => () => onTyped?.(false), [onTyped]);
  const title = useRef<ComponentRef<typeof Text>>(null);
  // Counts the taps that exchange the makes and the results, unlike typing.
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    // VoiceOver reads each step from its title, also once the cover is gone.
    if (!covered && title.current) AccessibilityInfo.sendAccessibilityEvent(title.current, 'focus');
  }, [covered, step, turn]);
  const page = useRef<FlatList<Engine>>(null);
  useLayoutEffect(() => {
    if (turn) page.current?.scrollToOffset({ offset: 0, animated: false });
  }, [turn]);
  const [entry] = useState(() => new Animated.Value(1));
  const previous = useRef(step);
  useLayoutEffect(() => {
    if (previous.current === step) return;
    previous.current = step;
    page.current?.scrollToOffset({ offset: 0, animated: false });
    if (reduced !== false) return;
    entry.setValue(0);
    const slide = Animated.timing(entry, { toValue: 1, duration: 250, useNativeDriver: true });
    slide.start();
    return () => {
      slide.stop();
      entry.setValue(1);
    };
  }, [step, entry, reduced]);
  const entering = {
    opacity: entry,
    transform: [{ translateX: entry.interpolate({ inputRange: [0, 1], outputRange: [24, 0] }) }],
  };

  const act = (action: Action) => {
    onTyped?.(true);
    setError('');
    if (action.type === 'model' && action.model !== model) setFailedPhoto(undefined);
    if (changesChoice(state, action)) selected();
    dispatch(action);
  };

  const retrying = useRetry();
  function save(confirmed: boolean) {
    try {
      const request = { adding, owner, car: typedCar(fields), level, finish, confirmed };
      const result = saveSetup(STORAGE, request);
      // The question about unusual values outlives the screen, and a widget may have opened another car.
      if (result === 'carChanged') {
        carChanged();
      } else if (result === 'unusualValues') {
        Alert.alert(
          t('Değerler alışılmadık'),
          t('Depo {tank} L, tüketim {average} L/100 km. Doğru mu?', {
            tank: fields.tank,
            average: fields.average,
          }),
          [
            { text: t('Düzelt'), style: 'cancel' },
            { text: t('Doğru, kaydet'), onPress: () => save(true) },
          ],
        );
      } else if (result === 'levelNotSaved') {
        levelNotSavedWithCar(retrying.button());
      } else if (result === 'saved') {
        carSaved(adding ? 'added' : 'first', true);
        onSaved();
      } else if (result === 'savedWithoutPicture') {
        carSaved(adding ? 'added' : 'first', false);
        onSaved();
      } else {
        refused();
        setError(t(CAR_MESSAGES[result]));
      }
    } catch (e) {
      console.error('Car not saved', e);
      notSaved(retrying.button());
    }
  }

  // Only the last step saves: a retry from an earlier one would save what isn't on screen.
  useEffect(() => retrying.keep(() => (step === 5 ? save(false) : false)));

  const car = `${model}, ${year}`;
  const [heading, lead] = {
    1: [t('Aracın hangisi?'), t('Depo ve tüketimi biz dolduracağız.')],
    2: [t('Kaç model?'), model],
    3: [t('Motoru hangisi?'), car],
    4: [drawn ? t('Aracın böyle görünecek') : t('Hangi renk?'), car],
    5: manual
      ? [t('Aracını anlat'), t('Dört bilgi yeter.')]
      : [
          t('Son bir bakış'),
          engine === 'none'
            ? t('Yakıt bilgisini gir, gerisi hazır.')
            : t('Hepsi hazır, istersen değiştir.'),
        ],
  }[step];
  // On the first step, back leaves a search for the makes before it leaves setup.
  const searching = step === 1 && query.trim() !== '';
  const search = (text: string) => {
    onTyped?.(text !== '' || state !== emptySetup);
    setQuery(text);
  };
  const searchByTap = (text: string) => {
    search(text);
    setTurn((n) => n + 1);
  };
  const back = step > 1 ? () => act({ type: 'back' }) : searching ? () => searchByTap('') : onExit;

  const header = (
    <View style={{ gap: 14, paddingBottom: 14 }}>
      <View>
        <Text ref={title} accessibilityRole="header" style={[s.title, { color: c.text }]}>
          {heading}
        </Text>
        <Text style={[s.lead, { color: c.muted }]}>{lead}</Text>
      </View>
      {step > 1 && (
        <Stage
          size={step === 4 ? 'large' : step === 5 ? 'low' : 'small'}
          finish={finish}
          tone={tone}
          bodyType={fields.bodyType}
          name={model ?? t('Araç')}
          onFailed={() => {
            setFailedPhoto(photo);
            setPainted(false);
          }}
          onShown={() => {
            setFailedPhoto(undefined);
            setPainted(true);
          }}
        />
      )}
      <Animated.View style={[{ gap: 14 }, entering]}>
        {step === 1 && (
          <>
            {!onExit &&
              removedCars().map((vehicle) => (
                <Link
                  key={vehicle.id}
                  label={t('{car} aracını geri getir', { car: `${vehicle.name} · #${vehicle.id}` })}
                  onPress={() => {
                    restoreCar(vehicle.id);
                    onSaved(true);
                  }}
                />
              ))}
            <ModelStep
              query={query}
              search={found}
              onQuery={search}
              onMake={searchByTap}
              onModel={(chosen) => act({ type: 'model', model: chosen })}
              onManual={() => act({ type: 'manual' })}
            />
          </>
        )}
        {step === 2 && model && (
          <YearStep
            model={model}
            year={year}
            tone={tone}
            onYear={(y) => act({ type: 'year', year: y })}
          />
        )}
        {step === 3 && (
          <EngineChoices
            count={engines.length}
            filters={filters}
            onFilters={(next) => {
              // Every tap on a filter sets it or takes it off.
              selected();
              setChosenFilters({ list, filters: next });
            }}
            onUnknown={() => act({ type: 'engine', engine: 'unknown' })}
          />
        )}
        {step === 4 && model && year && (
          <LookStep
            name={model}
            year={year}
            picture={picture}
            older={older}
            color={color}
            bodyType={fields.bodyType}
            photo={photo}
            drawn={drawn}
            onColour={(chosen) => act({ type: 'colour', color: chosen })}
            onOlder={(use) => act({ type: 'older', use })}
            onBody={(bodyType) => act({ type: 'body', bodyType })}
          />
        )}
        {step === 5 && (
          <LastStep
            manual={manual}
            fields={fields}
            note={fuelNote(state)}
            level={level}
            km={rangeKm(state)}
            onText={(field, text) => act({ type: field, text })}
            onBody={(bodyType) => act({ type: 'body', bodyType })}
            onHold={setDragging}
            onLevel={(chosen) => act({ type: 'level', level: chosen })}
          />
        )}
      </Animated.View>
    </View>
  );

  const ready = readyToSave(state);
  const button = (label: string, onPress: () => void, enabled = true) => (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !enabled }}
      disabled={!enabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        { backgroundColor: enabled ? c.accent : c.panel, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Text style={[s.buttonText, { color: enabled ? c.onAccent : c.muted }]}>{label}</Text>
    </Pressable>
  );

  // The background is outside the safe area, so that the glow reaches the top edge.
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
        style={[s.glow, { height: window.height * 0.45 }]}
      >
        <Wash colour={tone} from={dark ? GLOW.dark : GLOW.light} till={0} />
      </View>
      <SafeAreaView style={{ flex: 1 }} onAccessibilityEscape={back}>
        <StatusBar style="auto" />
        <View style={s.top}>
          <View style={s.side}>
            {back && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={step > 1 || searching ? t('Geri') : t('Vazgeç')}
                onPress={back}
                style={s.back}
              >
                <Text maxFontSizeMultiplier={1.4} style={[s.arrow, { color: c.text }]}>
                  ‹
                </Text>
              </Pressable>
            )}
          </View>
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel={t('Adım {step} / {total}', { step, total: STEPS.length })}
            style={s.bar}
          >
            {STEPS.map((n) => (
              <View key={n} style={[s.part, { backgroundColor: n <= step ? c.accent : c.line }]} />
            ))}
          </View>
          <View style={s.side} />
        </View>
        <FlatList
          ref={page}
          scrollEnabled={!dragging}
          data={shown}
          keyExtractor={(item) => JSON.stringify(item)}
          ListHeaderComponent={header}
          ListFooterComponent={
            step === 3 && !shown.length ? (
              <Text style={{ color: c.muted }}>{t('Bu seçimle motor kalmadı.')}</Text>
            ) : undefined
          }
          renderItem={({ item, index }) => (
            <EngineRow
              engine={item}
              first={index === 0}
              last={index === shown.length - 1}
              onPress={() => act({ type: 'engine', engine: item })}
            />
          )}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={s.page}
        />
        {(step === 4 || step === 5) && (
          <View style={s.foot}>
            {!!error && (
              <Text accessibilityRole="alert" style={{ color: c.amber }}>
                {error}
              </Text>
            )}
            {step === 4
              ? button(t('Devam'), () => act({ type: 'next' }))
              : button(t('Aracımı kaydet'), () => save(false), ready)}
          </View>
        )}
      </SafeAreaView>
    </View>
  );
}

const s = StyleSheet.create({
  glow: { position: 'absolute', top: 0, left: 0, right: 0 },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, minHeight: 48 },
  side: { width: 44 },
  back: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  arrow: { fontSize: 32, lineHeight: 36 },
  bar: { flex: 1, flexDirection: 'row', gap: 5, marginHorizontal: 6, paddingVertical: 8 },
  part: { flex: 1, height: 5, borderRadius: 3 },
  page: { paddingHorizontal: 22, paddingTop: 8, paddingBottom: 20 },
  title: { fontSize: 29, fontWeight: '700', letterSpacing: -0.6 },
  lead: { marginTop: 6, fontSize: 16 },
  foot: { paddingHorizontal: 22, paddingTop: 10, paddingBottom: 8, gap: 8 },
  button: {
    minHeight: 52,
    borderRadius: 26,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: { fontSize: 16, fontWeight: '600' },
});
