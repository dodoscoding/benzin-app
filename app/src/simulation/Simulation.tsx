import { useState } from 'react';
import { Image, Pressable, ScrollView, useColorScheme, View } from 'react-native';
import { number } from '../screens/model';
import { Button, dark, light, Header, Panel, pressed, s, Theme, Txt } from '../screens/ui';
import { metrics, models, type Action } from './fuel';
import { useTestServer } from './useTestServer';

const photos = [
  require('../../../garage-assets/bmw-3-series-sedan-2023.png'),
  require('../../../garage-assets/mercedes-benz-c-class-2024.png'),
  require('../../../garage-assets/mazda-3-2025.png'),
];

export function Simulation({ onExit }: { onExit: () => void }) {
  const c = useColorScheme() === 'dark' ? dark : light;
  const [index, select] = useState(0);
  const api = useTestServer();
  const [price, setPrice] = useState(200);
  const tank = api.cars[index];
  const { model, ml, last } = tank;
  const m = metrics(tank, price);
  const money = (value: number) => number(value, 2) + ' €';
  const litres = (value: number) => number(value / 1000, 2) + ' L';
  const act = (action: Action) => api.act(index, action);
  return (
    <Theme.Provider value={c}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        style={{ backgroundColor: c.bg }}
        contentContainerStyle={s.page}
      >
        <Header title="Yakıt simülasyonu" back={onExit} />
        {api.mode === 'local' ? (
          <Button
            title={api.busy ? 'Bağlanıyor…' : 'Yerel API’ye bağlan'}
            onPress={() => api.refresh()}
            secondary
          />
        ) : (
          <View style={s.stack}>
            <View style={s.between}>
              <Txt
                kind="button"
                color={api.mode === 'api' ? c.accent : c.amber}
                accessibilityLiveRegion="polite"
                style={s.flex}
              >
                {api.busy ? 'Bekleniyor…' : api.message || 'Yerel API · Bağlı'}
              </Txt>
              {api.mode === 'api' && (
                <Pressable
                  accessibilityRole="button"
                  hitSlop={6}
                  onPress={() => act(tank.engineRunning ? 'stop' : 'start')}
                >
                  <Txt kind="button" color={c.accent}>
                    {tank.engineRunning ? 'Motor açık' : 'Motor kapalı'}
                  </Txt>
                </Pressable>
              )}
              <Pressable accessibilityRole="button" hitSlop={8} onPress={() => api.refresh()}>
                <Txt color={c.accent} kind="button">
                  Yenile
                </Txt>
              </Pressable>
            </View>
            {api.mode === 'offline' && (
              <Txt kind="small">
                Sanal mesafe ile hesaplanır. Yenileme, tahmini sunucudaki değerle değiştirir.
              </Txt>
            )}
            {api.mode === 'blocked' && (
              <Txt kind="small">İşlemler durduruldu. Son geçerli değerler korunuyor.</Txt>
            )}
          </View>
        )}

        <View style={[s.row, { flexWrap: 'wrap' }]}>
          {models.map((car, i) => (
            <Pressable
              key={car.name}
              accessibilityRole="button"
              accessibilityState={{ selected: index === i }}
              onPress={() => select(i)}
              style={(p) => [
                {
                  backgroundColor: index === i ? c.primary : c.panel,
                  paddingHorizontal: 13,
                  paddingVertical: 13,
                  borderRadius: 18,
                },
                pressed(p),
              ]}
            >
              <Txt kind="button" color={index === i ? c.onPrimary : c.text}>
                {car.name.split(' ')[0]}
              </Txt>
            </Pressable>
          ))}
        </View>
        <Panel>
          <View style={s.between}>
            <View style={s.flex}>
              <Txt kind="heading">{model.name}</Txt>
              <Txt kind="big">{m.range} km</Txt>
              <Txt kind="small" color={c.muted}>
                Tahmini menzil
              </Txt>
            </View>
            <Image
              source={photos[index]}
              resizeMode="contain"
              style={{ width: '42%', height: 90 }}
            />
          </View>
          <View style={s.between}>
            <Txt kind="button">
              {litres(ml)} / {model.capacity} L
            </Txt>
            <Txt kind="button">%{number(m.percent, 1)}</Txt>
          </View>
          <View
            style={{ backgroundColor: c.soft, height: 12, borderRadius: 6, overflow: 'hidden' }}
          >
            <View
              style={{
                height: 12,
                width: `${m.percent}%`,
                backgroundColor: m.range < 100 ? c.amber : c.accent,
              }}
            />
          </View>
          <Txt kind="small" color={c.muted}>
            Örnek tüketim · {number(model.average, 1)} L/100 km
          </Txt>
          <Txt accessibilityLiveRegion="polite" color={m.range < 100 ? c.amber : c.text}>
            {ml === 0
              ? 'Depo boş. Devam etmek için yakıt ekle. '
              : m.range < 100
                ? 'Yakıt az. '
                : ''}
            {last < 0
              ? `Son sürüş · ${number(m.tripKm, 1)} km · ${litres(-last)} · ${money(m.lastCost)}`
              : last > 0
                ? `Dolum · +${litres(last)} · ${money(m.lastCost)}`
                : ml === model.capacity * 1000
                  ? 'Depo dolu.'
                  : 'Sürüş mesafesi seç veya yakıt ekle.'}
          </Txt>
        </Panel>
        <View style={s.stack}>
          <View style={s.row}>
            {[10, 50].map((km) => (
              <View key={km} style={s.flex}>
                <Button title={km + ' km sür'} onPress={() => act(km === 10 ? 10 : 50)} />
              </View>
            ))}
          </View>
          <View style={s.row}>
            <View style={s.flex}>
              <Button secondary title="+10 L ekle" onPress={() => act('add10')} />
            </View>
            <View style={s.flex}>
              <Button secondary title="Depoyu doldur" onPress={() => act('fill')} />
            </View>
          </View>
        </View>
        <Panel>
          <Txt kind="label" color={c.muted}>
            WIDGET ÖNİZLEMESİ · SİMÜLASYON
          </Txt>
          <Txt kind="heading">
            {model.name} · {m.range} km kaldı
          </Txt>
          <Txt>
            Toplam {number(m.km, 1)} km · {litres(tank.used)} tüketim
          </Txt>
          <Txt>Yakıt maliyeti · {money(m.cost)}</Txt>
          <Txt kind="small">Toplam dolum · {litres(tank.added)}</Txt>
          <View style={s.between}>
            <Button secondary title="−" onPress={() => setPrice((n) => Math.max(5, n - 5))} />
            <Txt kind="button">{money(price / 100)} / L</Txt>
            <Button secondary title="+" onPress={() => setPrice((n) => n + 5)} />
          </View>
          <Txt kind="small" color={c.muted}>
            Örnek litre fiyatı tüm araçların maliyetini yeniden hesaplar.
          </Txt>
        </Panel>
        <Button title="Bu aracı sıfırla" secondary onPress={() => act('reset')} />
        <Txt kind="small" color={c.muted}>
          {api.mode === 'local'
            ? 'Yerel denemeler çıkışta silinir.'
            : 'Sunucudaki denemeler sunucu kapanana kadar tutulur. Son geçerli veri cihazda önbelleğe alınır.'}{' '}
          Gerçek yolculuklara ve ana ekran widget’ına yazılmaz.
        </Txt>
        {api.mode !== 'local' && (
          <Panel>
            <Txt kind="heading">API testleri</Txt>
            <Txt kind="small">127.0.0.1 · Yalnızca sanal araçlar</Txt>
            <Button secondary title="Bağlantıyı kes" onPress={() => api.refresh('offline')} />
            <Button secondary title="Oturumu eskit" onPress={() => api.refresh('expired')} />
            <Button secondary title="Hatalı veri gönder" onPress={() => api.refresh('invalid')} />
            <Button secondary title="Kotayı doldur" onPress={() => api.refresh('quota')} />
            <Button title="API’den ayrıl" onPress={api.disconnect} />
          </Panel>
        )}
      </ScrollView>
    </Theme.Provider>
  );
}
