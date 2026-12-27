import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { fleet, selectCar } from '../db/fleet';
import { levelReadings, loadHistory } from '../db/history';
import { fuelState } from '../fuel/fuelState';
import { refused } from '../haptics';
import { levelSaved, notSaved } from '../popup/results';
import { useRetry } from '../popup/useRetry';
import { locale, t, type Text as Words } from '../i18n';
import { readRemembered } from '../liveFuel/auto';
import { lastRead, rememberedAdapter } from '../liveFuel/store';
import { ObdCard } from '../obd/ObdCard';
import { useColors } from '../screens/colors';
import { LevelGauge } from '../screens/LevelGauge';
import { Back, Row, s } from '../screens/rows';
import { number } from '../screens/trips';
import { SensorsCard, WHEEL_LABELS } from '../tyreSensors/SensorsCard';
import { onSensorsSaved, readSensors } from '../tyreSensors/store';
import { pressureNumber, showPressure, WHEELS } from '../weather/advice';
import { TyresPage } from '../weather/TyresPage';
import { readTyres } from '../weather/tyreStore';
import { hasAccount } from './accounts';
import { AccountSection, GIVES } from './AccountSection';
import { linkable, type Brand } from './brands';

type Part = 'account' | 'gauge' | 'obd' | 'tyres' | 'sensors';
const TITLES: Record<Part, Words> = {
  account: 'Canlı takip',
  gauge: 'Gösterge değeri',
  obd: 'OBD-II adaptörü',
  tyres: 'Lastik basıncı',
  sensors: 'Lastik sensörleri',
};

const at = (time: number) =>
  new Date(time).toLocaleString(locale(), {
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });

/** The level as the driver reads it from the car's gauge. */
function Gauge({
  tankLitres,
  onHold,
  done,
}: {
  tankLitres: number;
  onHold: (active: boolean) => void;
  done: () => void;
}) {
  const c = useColors();
  const [level, setLevel] = useState<number | null>(null);
  const [error, setError] = useState('');
  const retrying = useRetry();
  const save = () => {
    if (level === null) {
      refused();
      return setError(t('Önce göstergendeki yere kadar çek.'));
    }
    try {
      if (levelReadings.add({ time: Date.now(), level })) throw Error('Reading refused');
    } catch (e) {
      console.error('Level not saved', e);
      return void notSaved(retrying.button());
    }
    levelSaved();
    done();
  };
  useEffect(() => retrying.keep(save));
  return (
    <View style={{ gap: 12 }}>
      <LevelGauge
        level={level}
        onChange={(next) => {
          setError('');
          setLevel(next);
        }}
        tankLitres={tankLitres}
        onHold={onHold}
        title={t('Arabanın göstergesi neyi gösteriyor?')}
      />
      {!!error && (
        <Text accessibilityRole="alert" style={{ color: c.amber }}>
          {error}
        </Text>
      )}
      <View style={[s.group, { backgroundColor: c.panel }]}>
        <Row first label={t('Kaydet')} color={c.accent} opens={false} onPress={save} />
      </View>
    </View>
  );
}

/**
 * One car's fuel and tyres, the same for every maker: the estimate and typing, which need nothing,
 * and what is optional: the maker's account, where owners can link one, and devices.
 */
export function CarPage({
  carId,
  carName,
  brand,
  back,
}: {
  carId: number;
  carName: string;
  brand?: Brand;
  back: () => void;
}) {
  const c = useColors();
  const [part, open] = useState<Part>();
  const [pulling, setPulling] = useState(false);
  const [reading, setReading] = useState(false);
  const [, redraw] = useState(0);
  useEffect(() => onSensorsSaved(() => redraw((n) => n + 1)), []);

  const title = brand?.name ?? carName;
  const close = part ? () => open(undefined) : back;
  const history = loadHistory(carId);
  const isActive = fleet().active === carId;
  const page = (content: React.ReactNode, name: string, from: string) => (
    <ScrollView
      key={part ?? 'car'}
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={s.page}
      automaticallyAdjustKeyboardInsets
      scrollEnabled={!pulling}
      onAccessibilityEscape={close}
    >
      <Back label={from} onPress={close} />
      <Text accessibilityRole="header" style={[s.title, { color: c.text }]}>
        {name}
      </Text>
      {content}
    </ScrollView>
  );

  if (part === 'account' && brand && brand.api !== 'none')
    return page(
      <AccountSection api={brand.api} maker={brand.name} carId={carId} any={false} />,
      t(TITLES.account),
      title,
    );
  if (part && history)
    return page(
      part === 'gauge' ? (
        <Gauge tankLitres={history.car.tankLitres} onHold={setPulling} done={close} />
      ) : part === 'obd' ? (
        <ObdCard />
      ) : part === 'tyres' ? (
        <TyresPage carId={carId} />
      ) : (
        <SensorsCard carId={carId} />
      ),
      t(TITLES[part]),
      title,
    );

  const detail = { color: c.muted, fontSize: 15, lineHeight: 21 };
  const card = { backgroundColor: c.panel, borderRadius: 18, padding: 16, paddingBottom: 4 };
  const heading = { color: c.text, fontSize: 18, fontWeight: '600' as const };
  const value = { color: c.text, fontSize: 25, lineHeight: 34, fontWeight: '700' as const };
  const line = { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: c.line };
  const action = (label: string, onPress: () => void, busy = false) => (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: busy }}
      disabled={busy}
      onPress={onPress}
      style={({ pressed }) => [s.row, line, { marginTop: 0, opacity: pressed || busy ? 0.55 : 1 }]}
    >
      <Text style={[s.label, { color: c.accent, fontWeight: '600' }]}>{label}</Text>
      <Text style={[s.label, s.end, { color: c.accent }]}>›</Text>
    </Pressable>
  );

  const fuel = history && fuelState(history).estimate.fuel;
  const adapter = rememberedAdapter()?.carId === carId;
  const last = lastRead('obd');
  const { measured } = readTyres(carId);
  const sensors = readSensors(carId);
  const offered =
    brand && brand.api !== 'none' && linkable(brand) && !hasAccount(carId) && brand.api;

  return page(
    <>
      {brand && <Text style={detail}>{carName}</Text>}
      {brand && brand.api !== 'none' && hasAccount(carId) && (
        <AccountSection api={brand.api} maker={brand.name} carId={carId} any />
      )}
      {offered && (
        <View style={card}>
          <Text style={heading}>{t('Canlı takip')}</Text>
          <Text style={[detail, { marginTop: 4, marginBottom: 12 }]}>{t(GIVES[offered])}</Text>
          {action(t('{maker} hesabını bağla', { maker: title }), () => open('account'))}
        </View>
      )}

      <View style={card}>
        <Text style={heading}>{t('Yakıt')}</Text>
        <Text style={value}>
          {fuel ? t('Yaklaşık {litres} L', { litres: number(fuel.litres) }) : t('Bilinmiyor')}
        </Text>
        <Text style={[detail, { marginBottom: 12 }]}>
          {fuel
            ? t('Yolculuklarından ve son bilinen seviyeden hesaplandı.')
            : t('Bir kez gösterge değerini girersen uygulama hesaplamaya başlar.')}
          {adapter &&
            last?.carId === carId &&
            '\n' +
              t('Adaptörden son okuma, {when}: {result}', {
                when: at(last.time),
                result: last.text,
              })}
        </Text>
        {isActive ? (
          <>
            {adapter &&
              action(
                reading ? t('Okunuyor…') : t('Şimdi oku'),
                () => {
                  setReading(true);
                  void readRemembered().finally(() => setReading(false));
                },
                reading,
              )}
            {action(t('Gösterge değerini gir'), () => open('gauge'))}
            {action(adapter ? t('Adaptör ayarları') : t('OBD-II adaptörü bağla'), () =>
              open('obd'),
            )}
          </>
        ) : (
          action(t('Yakıtı girmek için bu aracı aktif yap'), () => {
            selectCar(carId);
            redraw((n) => n + 1);
          })
        )}
      </View>

      <View style={card}>
        <Text style={heading}>{t('Lastik basıncı')}</Text>
        {sensors ? (
          WHEELS.map((wheel) => (
            <View key={wheel} style={[s.row, { minHeight: 40 }]}>
              <Text style={[s.label, { color: c.text }]}>{t(WHEEL_LABELS[wheel])}</Text>
              <Text style={[s.label, s.end, { color: c.muted }]}>
                {showPressure(sensors[wheel].bar, 'bar')}
              </Text>
            </View>
          ))
        ) : (
          <Text style={value}>
            {measured
              ? `${WHEELS.map((wheel) => pressureNumber(measured[wheel], measured.unit)).join(' · ')} ${measured.unit}`
              : t('Bilinmiyor')}
          </Text>
        )}
        <Text style={[detail, { marginBottom: 12 }]}>
          {sensors
            ? t('Sensörlerden, {when}.', {
                when: at(Math.min(...WHEELS.map((wheel) => sensors[wheel].time))),
              })
            : measured
              ? t('Ön sol, ön sağ, arka sol, arka sağ. {source}, {when}.', {
                  source: measured.fromCar
                    ? t('Araçtan alındı')
                    : measured.fromSensors
                      ? t('Sensörlerden alındı')
                      : t('Elle girildi'),
                  when: at(measured.time),
                })
              : t('Basınçları elle girebilir veya sibop sensörü bağlayabilirsin.')}
        </Text>
        {action(sensors ? t('Lastik sayfasını aç') : t('Basınçları gir'), () => open('tyres'))}
        {action(sensors ? t('Sensör ayarları') : t('Lastik sensörü bağla'), () => open('sensors'))}
      </View>

      <Text style={[s.note, { color: c.muted }]}>
        {offered
          ? t('Hesap, adaptör ve sensör isteğe bağlıdır. Hiçbiri olmadan da elle girebilirsin.')
          : t('Üye olman veya ödeme yapman gerekmez. Adaptör ve sensör isteğe bağlıdır.')}
      </Text>
    </>,
    title,
    t('Yakıt ve lastik verisi'),
  );
}
