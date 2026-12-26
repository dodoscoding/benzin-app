import { getPermissionsAsync, requestPermissionsAsync } from 'expo-notifications';
import { type ReactNode, useEffect, useReducer, useState } from 'react';
import {
  Alert,
  AppState,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { subscribe } from '../db/changes';
import {
  assignTrip,
  audioRoute,
  bindings,
  cars,
  chooseNext,
  fleet,
  pairRoute,
  pending,
  removedCars,
  restoreCar,
  selectCar,
  unpair,
} from '../db/fleet';
import { DueDates } from '../due/DueDates';
import { askingToDelete, selected } from '../haptics';
import { bridge, onRouteChanged } from '../tracking/routeSource';
import { wheelStates } from '../weather/advice';
import { recommend } from '../weather/recommend';
import { TyresPage } from '../weather/TyresPage';
import { readTyres } from '../weather/tyreStore';
import { usualFor } from '../weather/usualFor';
import { CarPhoto } from './CarPhoto';
import { useColors } from './colors';
import { askToRemoveCar } from './removeCarDialog';
import { Back, Group, Row, s } from './rows';
import { clock, date, number } from './trips';
import { useLocalDay } from './useLocalDay';
import { t } from '../i18n';

/** The page of one car, or of its tyres. */
export type OpenCar = { id: number; tyres?: boolean };

/** The garage: every car with its photo, and behind each a page with all that belongs to it. */
export function FleetScreen({
  back,
  add,
  edit,
  move,
  car,
  onCar,
}: {
  back: () => void;
  add: () => void;
  /** Opens the form of a car, which is the open car from then on. */
  edit: (id: number) => void;
  /** A trip to give to another car. */
  move?: number;
  car?: OpenCar;
  onCar: (car?: OpenCar) => void;
}) {
  const c = useColors();
  const now = useLocalDay();
  const [, refresh] = useReducer((v: number) => v + 1, 0);
  const [recognition, showRecognition] = useState(false);
  useEffect(() => {
    const stop = subscribe(refresh);
    const listener = onRouteChanged(refresh);
    const state = AppState.addEventListener('change', refresh);
    return () => {
      state.remove();
      listener?.remove();
      stop();
    };
  }, []);
  const { active, riding, nextCar } = fleet();
  const all = cars(),
    routes = bindings(),
    route = audioRoute(),
    waiting = pending(),
    removed = removedCars();
  const label = (id: number) => all.find((v) => v.id === id)?.name ?? t('Araç seçilmedi');
  function link(id: number) {
    const device = audioRoute();
    if (!device || device.uid !== route?.uid) {
      refresh();
      Alert.alert(t('Bağlantı değişti'), t('Araç ses sistemine bağlanıp tekrar dene.'));
      return;
    }
    const prior = routes.find((r) => r.uid === device.uid);
    Alert.alert(
      t('Ses sistemini eşleştir'),
      [
        t('{device} bağlandığında yeni sürüşler {car} aracına kaydedilecek.', {
          device: device.name,
          car: label(id),
        }),
        prior && t('Önceki eşleştirme kaldırılacak.'),
        t('Kulaklık veya birden fazla araçta kullandığın bir cihazı seçme.'),
      ]
        .filter(Boolean)
        .join(' '),
      [
        { text: t('Vazgeç'), style: 'cancel' },
        { text: t('Eşleştir'), onPress: () => pairRoute(id, device) },
      ],
    );
  }
  /** A page of the garage. Each is a new scroll view, so that it opens at its top. */
  const page = (key: string, leave: () => void, children: ReactNode) => (
    <ScrollView
      key={key}
      style={{ backgroundColor: c.bg }}
      contentContainerStyle={s.page}
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps="handled"
      onAccessibilityEscape={leave}
    >
      {children}
    </ScrollView>
  );
  const title = (text: string) => (
    <Text accessibilityRole="header" style={[s.title, { color: c.text }]}>
      {text}
    </Text>
  );
  const stateOf = (id: number) =>
    riding === id
      ? t('Sürüş sürüyor')
      : riding === null && nextCar === id
        ? t('Sıradaki sürüş için seçili')
        : active === id
          ? t('Ana ekranda')
          : undefined;
  /** A car in the list: its photo, its name and what it is doing. */
  const carRow = (id: number, name: string, onPress: () => void, state = stateOf(id)) => (
    <Pressable
      key={id}
      accessibilityRole="button"
      accessibilityLabel={state ? `${name}, ${state}` : name}
      onPress={onPress}
      style={({ pressed }) => [
        own.car,
        { backgroundColor: c.panel, opacity: pressed ? 0.55 : 1 },
      ]}
    >
      <CarPhoto carId={id} style={own.thumbnail} />
      <View style={{ flex: 1 }}>
        <Text style={[own.name, { color: c.text }]}>{name}</Text>
        {state && (
          <Text style={[s.state, { color: id === active ? c.accent : c.muted }]}>{state}</Text>
        )}
      </View>
      <Text style={[s.label, { color: c.muted }]}>›</Text>
    </Pressable>
  );

  if (move)
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
        {page(
          'move',
          back,
          <>
            <Back label={t('Ana ekran')} onPress={back} />
            {title(t('Yolculuğu taşı'))}
            <Text style={[own.text, { color: c.muted }]}>
              {t('Yolculuk seçtiğin araca taşınır. İki aracın yakıt tahmini yeniden hesaplanır.')}
            </Text>
            <View style={own.cars}>
              {all
                .filter((v) => v.id !== active)
                .map((v) =>
                  carRow(
                    v.id,
                    v.name,
                    () => {
                      assignTrip(move, v.id);
                      selectCar(v.id);
                      back();
                    },
                    t('Bu araca taşı'),
                  ),
                )}
            </View>
          </>,
        )}
      </SafeAreaView>
    );

  const opened = car && all.find((v) => v.id === car.id);
  if (opened && car.tyres)
    return page(
      'tyres' + opened.id,
      () => onCar({ id: opened.id }),
      <>
        <Back label={opened.name} onPress={() => onCar({ id: opened.id })} />
        <TyresPage carId={opened.id} />
      </>,
    );
  if (opened) {
    const { id, name } = opened;
    const paired = routes.filter((r) => r.carId === id);
    const tyres = readTyres(id);
    const states = wheelStates(tyres.measured, recommend(tyres, usualFor(id), undefined, now));
    const state = stateOf(id);
    const tyreText = states
      ? Object.values(states).every((v) => v === 'ok')
        ? t('Uygun')
        : t('Kontrol et')
      : undefined;
    const pairable = route && !paired.some((r) => r.uid === route.uid);
    return page(
      'car' + id,
      () => onCar(undefined),
      <>
        <Back label={t('Araçlarım')} onPress={() => onCar(undefined)} />
        <View style={{ alignItems: 'center' }}>
          <CarPhoto carId={id} style={own.photo} />
          <Text accessibilityRole="header" style={[own.big, { color: c.text }]}>
            {name}
          </Text>
          {state && <Text style={[s.label, { color: c.muted }]}>{state}</Text>}
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            if (id !== active) selected();
            selectCar(id);
            back();
          }}
          style={({ pressed }) => [
            own.open,
            { backgroundColor: c.accent, opacity: pressed ? 0.55 : 1 },
          ]}
        >
          <Text style={[own.openText, { color: c.onAccent }]}>
            {id === active ? t('Ana ekrana dön') : t('Ana ekranda göster')}
          </Text>
        </Pressable>
        <Group title={t('Araç')}>
          <Row first label={t('Bilgileri ve fotoğrafı')} onPress={() => edit(id)} />
          <Row
            label={t('Lastik basıncı')}
            value={tyreText}
            onPress={() => onCar({ id, tyres: true })}
          />
        </Group>
        <Group title={t('Seyrüsefer ve sigorta')}>
          <View style={own.dates}>
            <DueDates carId={id} />
          </View>
        </Group>
        {all.length > 1 && (riding === null || paired.length > 0 || pairable) && (
          <Group
            title={t('Sürüşler')}
            note={
              paired.length
                ? t('Eşleştirdiğin ses sistemi bağlanınca yeni sürüşler bu araca kaydedilir.')
                : t(
                    'Arabanın ses sistemine bağlanınca burada eşleştirebilirsin. Sonra sürüşler kendiliğinden bu araca kaydedilir.',
                  )
            }
          >
            {riding === null && (
              <View style={s.row}>
                <Text style={[s.label, { color: c.text, flex: 1 }]}>
                  {t('Sıradaki sürüş bu araçla')}
                </Text>
                <Switch
                  accessibilityLabel={t('Sıradaki sürüş bu araçla')}
                  value={nextCar === id}
                  onValueChange={(on) => chooseNext(on ? id : null)}
                  trackColor={{ true: c.accent }}
                />
              </View>
            )}
            {paired.map((r, i) => (
              <Row
                key={r.uid}
                first={riding !== null && i === 0}
                label={r.name}
                value={t('Kaldır')}
                opens={false}
                onPress={() => unpair(r.uid)}
              />
            ))}
            {pairable && (
              <Row
                first={riding !== null && !paired.length}
                label={t('{device} ile eşleştir', { device: route.name })}
                opens={false}
                color={c.accent}
                onPress={() => link(id)}
              />
            )}
          </Group>
        )}
        <View style={[s.group, { backgroundColor: c.panel }]}>
          <Row
            first
            label={t('Aracı kaldır')}
            color={c.red}
            opens={false}
            onPress={() => {
              askingToDelete();
              askToRemoveCar(id, name, (anyLeft) => {
                onCar(undefined);
                if (!anyLeft) back();
              });
            }}
          />
        </View>
      </>,
    );
  }

  if (recognition) {
    const leave = () => showRecognition(false);
    const owner = route && routes.find((r) => r.uid === route.uid);
    return page(
      'recognition',
      leave,
      <>
        <Back label={t('Araçlarım')} onPress={leave} />
        {title(t('Aracı otomatik tanı'))}
        <Group
          title={t('Şimdi bağlı olan')}
          note={t(
            'Eşleştirmek için aracın sayfasını aç. Birden çok araç varsa, tanınmayan sürüşler sen araç seçene kadar yakıt hesabına katılmaz.',
          )}
        >
          <View style={s.row}>
            <View style={{ flex: 1 }}>
              <Text style={[s.label, { color: c.text }]}>
                {route?.name ?? t('Bağlı cihaz yok')}
              </Text>
              <Text style={[s.state, { color: c.muted }]}>
                {!route
                  ? t('Araç ses sistemini iPhone’da ses çıkışı olarak seç')
                  : owner
                    ? t('{car} ile eşleşti', { car: label(owner.carId) })
                    : t('Bir araçla eşleşmedi')}
              </Text>
            </View>
          </View>
          <Row label={t('Bağlantıyı yenile')} opens={false} color={c.accent} onPress={refresh} />
        </Group>
        <Group
          title={t('Nasıl çalışır?')}
          note={
            t(
              'Bluetooth, USB veya CarPlay ile ses çıkışı olan araç, sürüş algılandığında seçilir. Arka planda da çalışması için takibi ve “Her Zaman” konum iznini aç. Yalnızca şarj eden kablo tanınmaz.',
            ) + (bridge ? ' ' + t('Kilit ekranına “Aktif araç” widget’ını ekleyebilirsin.') : '')
          }
        >
          {bridge ? (
            <Row
              first
              label={t('Kilit ekranı bildirimlerini kontrol et')}
              opens={false}
              onPress={() => void checkNotifications()}
            />
          ) : null}
        </Group>
      </>,
    );
  }

  return page(
    'list',
    back,
    <>
      {title(t('Araçlarım'))}
      {waiting.length > 0 && (
        <Text style={[own.text, { color: c.text }]}>
          {t('Şu yolculuklarda hangi araçtaydın? Seçene kadar yakıt hesabına katılmazlar.')}
        </Text>
      )}
      {waiting.map((trip) => (
        <Group
          key={trip.id}
          title={`${date(trip.startedAt)}, ${clock(trip.startedAt)} · ${number(trip.distanceKm, 1)} km`}
        >
          {all.map((v, i) => (
            <Row
              key={v.id}
              first={i === 0}
              label={v.name}
              opens={false}
              onPress={() => assignTrip(trip.id, v.id)}
            />
          ))}
          <Row
            label={t('Başka araç, hesaba katma')}
            opens={false}
            onPress={() => assignTrip(trip.id, active, true)}
          />
        </Group>
      ))}
      {riding === 0 && (
        <Text style={[own.text, { color: c.text }]}>
          {t('Sürüş sürüyor. Park edince araç seç.')}
        </Text>
      )}
      <View style={own.cars}>
        {all.map((v) => carRow(v.id, v.name, () => onCar({ id: v.id })))}
        <Pressable
          accessibilityRole="button"
          onPress={add}
          style={({ pressed }) => [own.add, { borderColor: c.line, opacity: pressed ? 0.55 : 1 }]}
        >
          <Text style={[s.label, { color: c.accent, fontWeight: '600' }]}>{t('+ Araç ekle')}</Text>
        </Pressable>
      </View>
      {(all.length > 1 || routes.length > 0) && (
        <View style={[s.group, { backgroundColor: c.panel }]}>
          <Row first label={t('Aracı otomatik tanı')} onPress={() => showRecognition(true)} />
        </View>
      )}
      {removed.length > 0 && (
        <Group title={t('Kaldırılan araçlar')}>
          {removed.map((v, i) => (
            <Row
              key={v.id}
              first={i === 0}
              label={v.name}
              value={t('Geri getir')}
              opens={false}
              onPress={() => {
                restoreCar(v.id);
                back();
              }}
            />
          ))}
        </Group>
      )}
    </>,
  );
}

async function checkNotifications() {
  const current = await getPermissionsAsync();
  const status =
    current.granted || !current.canAskAgain ? current : await requestPermissionsAsync();
  Alert.alert(
    status.granted ? t('Bildirim izni açık') : t('Bildirim izni kapalı'),
    status.granted
      ? t('Canlı Etkinlik başlatılamazsa algılanan araç için yakıt ve menzil bildirimi gösterilir.')
      : t('iPhone Ayarları → Bildirimler bölümünden kilit ekranı bildirimlerini açabilirsin.'),
  );
}

const own = StyleSheet.create({
  text: { fontSize: 15, lineHeight: 21 },
  cars: { gap: 12 },
  car: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 18,
    paddingVertical: 12,
    paddingLeft: 12,
    paddingRight: 16,
  },
  thumbnail: { width: 116, height: 76 },
  name: { fontSize: 18, lineHeight: 24, fontWeight: '600' },
  add: {
    minHeight: 56,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photo: { width: '100%', height: 210 },
  big: { fontSize: 26, lineHeight: 34, fontWeight: '700', textAlign: 'center' },
  open: { minHeight: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  openText: { fontSize: 16, lineHeight: 22, fontWeight: '600' },
  dates: { paddingVertical: 4 },
});
