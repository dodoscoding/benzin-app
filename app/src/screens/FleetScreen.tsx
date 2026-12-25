import { stopTracking } from '../tracking/tracker';
import { bridge, onRouteChanged } from '../tracking/routeSource';
import { getPermissionsAsync, requestPermissionsAsync } from 'expo-notifications';
import { useEffect, useReducer } from 'react';
import { Alert, AppState, Pressable, SafeAreaView, ScrollView, Text, View } from 'react-native';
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
  removeCar,
  removedCars,
  restoreCar,
  selectCar,
  unpair,
} from '../db/fleet';
import { DueDates } from '../due/DueDates';
import { clock, date, number } from './trips';
import { useColors } from './colors';

export function FleetScreen({
  back,
  add,
  move,
}: {
  back: () => void;
  add: () => void;
  move?: number;
}) {
  const c = useColors();
  const [, refresh] = useReducer((v: number) => v + 1, 0);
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
    waiting = pending();
  const label = (id: number) => all.find((v) => v.id === id)?.name ?? 'Araç seçilmedi';
  const card = { backgroundColor: c.panel, padding: 15, borderRadius: 18, gap: 6 };
  const title = { color: c.text, fontWeight: '600' as const, fontSize: 17 };
  const detail = { color: c.muted, lineHeight: 20, fontSize: 14 };
  const button = (name: string, action: () => void, key = name) => (
    <Pressable
      key={key}
      accessibilityRole="button"
      style={({ pressed }) => ({
        opacity: pressed ? 0.55 : 1,
        minHeight: 44,
        justifyContent: 'center',
      })}
      onPress={action}
    >
      <Text style={{ color: c.accent, fontSize: 15, fontWeight: '600' }}>{name}</Text>
    </Pressable>
  );
  function remove(id: number, name: string) {
    const last = all.length === 1;
    Alert.alert(
      name + ' · #' + id + ' kaldırılsın mı?',
      'Eşleştirmeler kaldırılır. Yakıt ve sürüş geçmişin korunur. Aracı daha sonra geri getirebilirsin.' +
        (last ? ' Son araç kaldırılınca takip durur ve araç ekleme ekranı açılır.' : ''),
      [
        { text: 'Vazgeç', style: 'cancel' },
        {
          text: 'Aracı kaldır',
          style: 'destructive',
          onPress: () => {
            try {
              if (!removeCar(id)) {
                Alert.alert('Devam eden sürüşün aracı kaldırılamaz.');
                return;
              }
              if (!cars().length) {
                void stopTracking().catch(() =>
                  Alert.alert('Takip durdurulamadı. Ayarlardan kontrol et.'),
                );
                back();
              }
            } catch {
              Alert.alert('Araç kaldırılamadı. Tekrar dene.');
            }
          },
        },
      ],
    );
  }
  function link(id: number) {
    const device = audioRoute();
    if (!device || device.uid !== route?.uid) {
      refresh();
      Alert.alert('Bağlantı değişti', 'Araç ses sistemine bağlanıp tekrar dene.');
      return;
    }
    const prior = routes.find((r) => r.uid === device.uid);
    Alert.alert(
      'Ses sistemini eşleştir',
      device.name +
        ' bağlandığında yeni sürüşler ' +
        label(id) +
        ' aracına kaydedilecek.' +
        (prior ? ' Önceki eşleştirme kaldırılacak.' : '') +
        ' Kulaklık veya birden fazla araçta kullandığın bir cihazı seçme.',
      [
        { text: 'Vazgeç', style: 'cancel' },
        { text: 'Eşleştir', onPress: () => pairRoute(id, device) },
      ],
    );
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }} onAccessibilityEscape={back}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, gap: 13, paddingBottom: 36 }}>
        {button('‹  Ana ekran', back)}
        <View
          style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <Text
            accessibilityRole="header"
            style={{ fontWeight: '700', fontSize: 23, color: c.text }}
          >
            {move ? 'Yolculuğu taşı' : 'Araçlarım'}
          </Text>
          {!move && button('+ Araç ekle', add)}
        </View>
        {move ? (
          <Text style={detail}>
            Yolculuk seçtiğin araca taşınır. İki aracın yakıt tahmini yeniden hesaplanır.
          </Text>
        ) : (
          <>
            {riding !== null && (
              <Text style={title}>
                Sürüş sürüyor · {riding === 0 ? 'Park edince araç seç' : label(riding)}
              </Text>
            )}
            {waiting.length > 0 && <Text style={title}>Araç bekleyen yolculuklar</Text>}
            {waiting.map((t) => (
              <View key={t.id} style={card}>
                <Text style={title}>
                  {number(t.distanceKm, 1)} km · {clock(t.startedAt)}
                </Text>
                <Text style={detail}>{date(t.startedAt)} · Hangi araçtaydın?</Text>
                {all.map((v) =>
                  button(v.name + ' aracına kaydet', () => assignTrip(t.id, v.id), String(v.id)),
                )}
                {button('Başka araç · Hesaba katma', () => assignTrip(t.id, active, true))}
              </View>
            ))}
            <Text style={detail}>
              Araç açmak sadece ekranda gördüğün kayıtları değiştirir. Sürüşten önce bir araç
              seçersen bu seçim bir kez kullanılır ve otomatik eşleştirmenin önüne geçer.
            </Text>
            {riding === null &&
              nextCar !== null &&
              button('Sıradaki sürüş · ' + label(nextCar) + ' · İptal et', () => chooseNext(null))}
            <View style={card}>
              <Text style={title}>Bluetooth, USB ve CarPlay</Text>
              <Text style={detail}>
                {route
                  ? 'Ses çıkışı · ' + route.name
                  : 'Araç ses sistemini iPhone’da ses çıkışı olarak seç, sonra bağlantıyı yenile.'}
              </Text>
              <Text style={detail}>
                Yalnızca eşleştirdiğin ses çıkışı sürüş başında tanınır. Birden çok araç varsa
                tanınmayan sürüşler sen seçene kadar yakıt hesabına katılmaz.
              </Text>
              <Text style={detail}>
                Eşleştirdiğin araç bağlantıda ve sürüş algılandığında otomatik seçilir. Arka plan
                için takibi ve “Her Zaman” konum iznini aç.
                {bridge ? ' Kilit ekranına “Aktif araç” widget’ını ekle.' : ''} Sadece şarj eden
                kablo tanınmaz.
              </Text>
              {route && (
                <Text style={title}>
                  {routes.find((r) => r.uid === route.uid)
                    ? 'Bağlı · ' + label(routes.find((r) => r.uid === route.uid)!.carId)
                    : 'Eşleşme bekleniyor'}
                </Text>
              )}
              {bridge &&
                button('Kilit ekranı bildirimlerini kontrol et', async () => {
                  const current = await getPermissionsAsync();
                  const status =
                    current.granted || !current.canAskAgain
                      ? current
                      : await requestPermissionsAsync();
                  Alert.alert(
                    status.granted ? 'Bildirim izni açık' : 'Bildirim izni kapalı',
                    status.granted
                      ? 'Canlı Etkinlik başlatılamazsa algılanan araç için yakıt ve menzil bildirimi gösterilir.'
                      : 'iPhone Ayarları → Bildirimler bölümünden kilit ekranı bildirimlerini açabilirsin.',
                  );
                })}
              {button('Bağlantıyı yenile', refresh)}
            </View>
          </>
        )}
        {all
          .filter((v) => !move || v.id !== active)
          .map((v) => (
            <View key={v.id} style={card}>
              <Text style={title}>
                {v.name} · #{v.id}
              </Text>
              {move ? (
                button('Bu araca taşı', () => {
                  assignTrip(move, v.id);
                  selectCar(v.id);
                  back();
                })
              ) : (
                <>
                  {button(active === v.id ? '✓ Açık araç · Ana ekrana dön' : 'Aracı aç  ›', () => {
                    selectCar(v.id);
                    back();
                  })}
                  {riding === null &&
                    nextCar !== v.id &&
                    button('Sıradaki sürüş için seç', () => chooseNext(v.id))}
                  {routes
                    .filter((r) => r.carId === v.id)
                    .map((r) =>
                      button(r.name + ' · Eşleştirmeyi kaldır', () => unpair(r.uid), r.uid),
                    )}
                  {route &&
                    !routes.some((r) => r.carId === v.id && r.uid === route.uid) &&
                    button(route.name + ' ile eşleştir', () => link(v.id))}
                  <DueDates carId={v.id} />
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => remove(v.id, v.name)}
                    style={{ minHeight: 44, justifyContent: 'center' }}
                  >
                    <Text style={{ color: '#dc4747', fontWeight: '600' }}>Aracı kaldır</Text>
                  </Pressable>
                </>
              )}
            </View>
          ))}
        {!move && removedCars().length > 0 && (
          <View style={card}>
            <Text style={title}>Kaldırılan araçlar</Text>
            {removedCars().map((v) =>
              button(v.name + ' · #' + v.id + ' geri getir', () => {
                restoreCar(v.id);
                back();
              }),
            )}
          </View>
        )}
        {!move && (
          <Text style={detail}>
            {bridge
              ? 'Her araç için bir “Aracım” widget’ı ekleyebilirsin. Widget’ı düzenlerken hangi aracın gösterileceğini seç.'
              : 'Widget, ana ekranda açık olan aracı gösterir.'}
          </Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
