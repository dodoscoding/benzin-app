import { useState } from 'react';
import { Pressable, SafeAreaView, Switch, useColorScheme, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { EntryScreen } from './EntryScreen';
import { FuelScreen } from './FuelScreen';
import { MainScreen } from './MainScreen';
import { SettingsScreen } from './SettingsScreen';
import { SetupScreen } from './SetupScreen';
import { TripDetailsScreen, TripsScreen } from './TripsScreen';
import {
  latestDrive,
  type Drive,
  type Estimate,
  type Fill,
  type Reading,
  type Tracking,
  type Vehicle,
} from './model';
import { Button, dark, Icon, light, Panel, pressed, s, Theme, Txt, useTheme } from './ui';

import { savedFinish } from '../garage/GarageScreen';
import { findCar } from '../garage/garage';
const tabs = { home: 'Pano', pump: 'Yakıt', trips: 'Yolculuklar' } as const;
type Tab = keyof typeof tabs;
type Detail = 'fill' | 'reading' | 'settings';

const hour = 3600000;
const now = Date.now();
const sampleCar: Vehicle = { name: 'C 200', body: 'sedan', capacity: 50, average: 7 };
const sampleTrips: Drive[] = [
  {
    id: 1,
    startedAt: now - hour,
    endedAt: now - 0.5 * hour,
    averageMovingKmh: 35,
    distanceKm: 14.8,
    fuelLitres: 1.24,
    excluded: false,
  },
  {
    id: 2,
    startedAt: now - 4 * hour,
    endedAt: now - 3 * hour,
    averageMovingKmh: 84,
    distanceKm: 78.2,
    fuelLitres: 4.65,
    excluded: false,
  },
  {
    id: 3,
    startedAt: now - 25 * hour,
    endedAt: now - 24.75 * hour,
    averageMovingKmh: 32,
    distanceKm: 7.2,
    fuelLitres: 0.6,
    excluded: false,
  },
  {
    id: 4,
    startedAt: now - 51 * hour,
    endedAt: now - 49.7 * hour,
    averageMovingKmh: 92,
    distanceKm: 105.1,
    fuelLitres: 6.25,
    excluded: false,
  },
];

// Placeholder for the shared dial from #13. Uses the same estimate as the panel.
function PreviewDial({ percent }: { percent: number }) {
  const c = useTheme();
  return (
    <View style={{ alignItems: 'center', paddingVertical: 6, gap: 12 }}>
      <Txt kind="big">%{percent}</Txt>
      <View style={{ width: '100%', flexDirection: 'row', gap: 4 }}>
        {Array.from({ length: 25 }, (_, i) => (
          <View
            key={i}
            style={{
              height: i % 6 === 0 ? 35 : 24,
              flex: 1,
              borderRadius: 3,
              backgroundColor: i < Math.round(percent / 4) ? c.accent : c.soft,
            }}
          />
        ))}
      </View>
    </View>
  );
}

export function ScreenPreview({
  onExit,
  initialBody = 'sedan',
  initialPercent = 66.08,
  initialNight,
}: {
  onExit?: () => void;
  initialBody?: Vehicle['body'];
  initialPercent?: number;
  initialNight?: boolean;
} = {}) {
  const scheme = useColorScheme();
  const [night, setNight] = useState(initialNight ?? scheme === 'dark');
  const c = night ? dark : light;
  const [tab, setTab] = useState<Tab>('home');
  const [detail, setDetail] = useState<Detail>();
  const [finish] = useState(savedFinish);
  const car = findCar(finish?.id);
  const [vehicle, setVehicle] = useState<Vehicle | null>({
    ...sampleCar,
    body: initialBody,
    finish,
    name: car
      ? car.name + ' · ' + car.year
      : { sedan: sampleCar.name, hatchback: 'Hatchback', suv: 'SUV' }[initialBody],
  });
  const [percent, setPercent] = useState(initialPercent);
  const [updatedAt, setUpdatedAt] = useState(sampleTrips[0].endedAt);
  const [correctedAt, setCorrectedAt] = useState(now - 60 * hour);
  const [tracking, setTracking] = useState<Tracking>('on');
  const [trips, setTrips] = useState(sampleTrips);
  const [selected, setSelected] = useState<number>();
  const [fills, setFills] = useState<Fill[]>([
    { time: now - 60 * hour, litres: 35.64, full: true },
    { time: now - 170 * hour, litres: 18, full: false },
  ]);
  const [readings, setReadings] = useState<Reading[]>([{ time: now - 72 * hour, km: 48120 }]);
  const [notice, setNotice] = useState('');
  const trip = trips.find((t) => t.id === selected);
  const back = () => {
    setDetail(undefined);
    setNotice('');
  };
  const openTrip = (t: Drive) => setSelected(t.id);
  const entries = { onFill: () => setDetail('fill'), onReading: () => setDetail('reading') };
  const systemSettings = () =>
    setNotice('Önizlemede iOS ayarları açılmaz. Takibi Ayarlar’dan deneyebilirsin.');
  // Illustrative values only. Production estimates are supplied by #13.
  const average = vehicle?.average ?? sampleCar.average;
  const range = vehicle ? Math.round((vehicle.capacity * percent) / average) : 0;
  const fullRange = vehicle ? Math.round((vehicle.capacity * 100) / average) : 0;
  const margin = Math.round(fullRange * 0.05);
  const estimate: Estimate = {
    percent,
    range,
    minKm: Math.max(0, range - margin),
    maxKm: Math.min(fullRange, range + margin),
    city: average * 1.2,
    highway: average * 0.85,
    correctedAt,
  };

  function reset() {
    setVehicle(null);
    setTrips([]);
    setFills([]);
    setReadings([]);
    setTab('home');
    back();
  }

  function content() {
    if (!vehicle)
      return (
        <SetupScreen
          onFinish={(car, level, request) => {
            setVehicle(car);
            setUpdatedAt(Date.now());
            setPercent(level);
            setCorrectedAt(Date.now());
            setTracking(request ? 'on' : 'off');
          }}
        />
      );
    if (detail === 'fill')
      return (
        <EntryScreen
          kind="fill"
          capacity={vehicle.capacity}
          back={back}
          onSave={(entry) => {
            setFills([entry, ...fills]);
            setUpdatedAt(Date.now());
            if (entry.time >= correctedAt) {
              setPercent(
                entry.full
                  ? 100
                  : Math.min(100, Math.round(percent + (100 * entry.litres) / vehicle.capacity)),
              );
              if (entry.full) setCorrectedAt(entry.time);
            }
            back();
            setTab('pump');
          }}
        />
      );
    if (detail === 'reading')
      return (
        <EntryScreen
          kind="reading"
          history={readings}
          back={back}
          onSave={(entry) => {
            setReadings([entry, ...readings]);
            setUpdatedAt(Date.now());
            back();
            setNotice('Kilometre kaydedildi.');
          }}
        />
      );
    if (detail === 'settings')
      return (
        <SettingsScreen
          back={back}
          percent={percent}
          tracking={tracking}
          onSystemSettings={systemSettings}
          onDelete={reset}
          onExport={() => setNotice('Önizlemede dosya paylaşılmaz.')}
          onCorrect={(level) => {
            setPercent(level);
            setCorrectedAt(Date.now());
            setUpdatedAt(Date.now());
            back();
          }}
        >
          <Panel>
            <Txt kind="label">ÖNİZLEME SEÇENEKLERİ</Txt>
            <View style={s.between}>
              <Txt>Koyu görünüm</Txt>
              <Switch accessibilityLabel="Koyu görünüm" value={night} onValueChange={setNight} />
            </View>
            <Button
              title="Düşük yakıtı dene"
              onPress={() => {
                setPercent(8);
                setUpdatedAt(Date.now());
                back();
              }}
            />
            <Button
              title="Konum iznini değiştir"
              onPress={() =>
                setTracking(tracking === 'on' ? 'limited' : tracking === 'limited' ? 'off' : 'on')
              }
            />
            <Button title="Kurulumu dene" onPress={reset} />
          </Panel>
        </SettingsScreen>
      );
    if (tab === 'trips')
      return <TripsScreen trips={trips} onOpen={openTrip} back={() => setTab('home')} />;
    if (tab === 'pump')
      return (
        <FuelScreen
          {...entries}
          estimate={estimate}
          dial={<PreviewDial percent={Math.round(percent)} />}
          fills={fills}
        />
      );
    return (
      <MainScreen
        {...entries}
        vehicle={vehicle}
        tracking={tracking}
        estimate={estimate}
        lastTrip={latestDrive(trips)}
        updatedAt={updatedAt}
        onTrip={openTrip}
        onTrips={() => setTab('trips')}
        onFuel={() => setTab('pump')}
        onSettings={() => setDetail('settings')}
        onSystemSettings={systemSettings}
      />
    );
  }

  return (
    <Theme.Provider value={c}>
      <SafeAreaView style={{ flex: 1, backgroundColor: c.bg }}>
        <StatusBar style={night ? 'light' : 'dark'} />
        {onExit && (
          <Pressable
            accessibilityRole="button"
            onPress={onExit}
            style={[s.between, { paddingHorizontal: 20, minHeight: 44 }]}
          >
            <Txt kind="small" color={c.muted}>
              Örnek veriler
            </Txt>
            <Txt kind="button">Sürüş testine dön</Txt>
          </Pressable>
        )}
        {notice && (
          <Pressable
            accessibilityRole="button"
            onPress={() => setNotice('')}
            style={[s.row, { padding: 16, backgroundColor: c.soft }]}
          >
            <Txt style={s.flex}>{notice}</Txt>
            <Txt kind="button">Tamam</Txt>
          </Pressable>
        )}
        {content()}
        {trip && (
          <TripDetailsScreen
            trip={trip}
            back={() => setSelected(undefined)}
            onExclude={(excluded) => {
              setUpdatedAt(Date.now());
              setTrips((current) =>
                current.map((t) => (t.id === trip.id ? { ...t, excluded } : t)),
              );
              setSelected(undefined);
            }}
          />
        )}
        {vehicle && !detail && (
          <View style={[s.row, { paddingVertical: 8, backgroundColor: c.panel }]}>
            {(Object.keys(tabs) as Tab[]).map((key) => {
              const color = tab === key ? c.accent : c.muted;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: tab === key }}
                  style={(p) => [
                    s.flex,
                    { alignItems: 'center', gap: 4, paddingVertical: 4 },
                    pressed(p),
                  ]}
                  onPress={() => {
                    setNotice('');
                    setTab(key);
                  }}
                >
                  <Icon name={key} color={color} />
                  <Txt kind="small" style={{ fontWeight: '600' }} color={color}>
                    {tabs[key]}
                  </Txt>
                </Pressable>
              );
            })}
          </View>
        )}
      </SafeAreaView>
    </Theme.Provider>
  );
}
