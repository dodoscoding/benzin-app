import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import type { Vehicle } from './model';
import { Button, cars, ErrorText, Field, Icon, Page, Panel, pressed, s, Txt, useTheme } from './ui';
import { decimal, levelError } from './validation';

import { Garage, GarageImage, savedFinish } from '../garage/GarageScreen';
import { findCar } from '../garage/garage';
const bodies = { sedan: 'Sedan', hatchback: 'Hatchback', suv: 'SUV' } as const;

type Props = { onFinish: (vehicle: Vehicle, percent: number, requestTracking: boolean) => void };

export function SetupScreen({ onFinish }: Props) {
  const c = useTheme();
  const [finish, setFinish] = useState(savedFinish);
  const [showGarage, openGarage] = useState(false);
  const [name, setName] = useState(findCar(finish?.id)?.name ?? '');
  const [body, setBody] = useState<Vehicle['body']>('sedan');
  const [tank, setTank] = useState('');
  const [rate, setRate] = useState('');
  const [level, setLevel] = useState('');
  const [error, setError] = useState('');
  const [location, setLocation] = useState(false);

  const capacity = decimal(tank);
  const average = decimal(rate);
  function next() {
    if (!name.trim()) return setError('Aracına bir ad ver.');
    if (!(capacity > 0 && Number.isFinite(capacity)))
      return setError('Depo kapasitesi sıfırdan büyük olmalı.');
    if (!(average > 0 && Number.isFinite(average)))
      return setError('Ortalama tüketim sıfırdan büyük olmalı.');
    if (levelError(level)) return setError(levelError(level));
    setError('');
    setLocation(true);
  }

  function completeSetup(track: boolean) {
    onFinish({ name: name.trim(), body, capacity, average, finish }, decimal(level), track);
  }

  if (showGarage)
    return (
      <Garage
        temporary
        initial={finish}
        onExit={() => openGarage(false)}
        onSave={(f) => {
          setFinish(f);
          setName(findCar(f.id)?.name ?? '');
          openGarage(false);
        }}
      />
    );
  if (location)
    return (
      <Page key="location" title="Yolculuk takibi" back={() => setLocation(false)}>
        <Panel>
          <Icon name="location" size={38} color={c.accent} />
          <Txt kind="heading">Telefonun cebindeyken de ölçelim</Txt>
          <Txt>
            Benzin, sürüşün başladığını anlamak ve mesafeyi ölçmek için hareket ve konum bilgilerini
            kullanır.
          </Txt>
          <Txt>
            Uygulama kapalıyken de yolculuklarını kaydetmek için konum iznini “Her Zaman” olarak
            seç. Konum verilerin telefonunda kalır.
          </Txt>
        </Panel>
        <Button title="Takibi başlat" onPress={() => completeSetup(true)} />
        <Button secondary title="Şimdilik geç" onPress={() => completeSetup(false)} />
      </Page>
    );

  return (
    <Page title="Aracını ekle">
      <Field
        label="Araç adı"
        placeholder="Örn. Arabam"
        value={name}
        onChangeText={setName}
        maxLength={32}
      />
      <Button title="Garajdan seç" secondary onPress={() => openGarage(true)} />
      {finish ? (
        <>
          <GarageImage finish={finish} />
          <Button secondary title="Genel kasa kullan" onPress={() => setFinish(undefined)} />
        </>
      ) : (
        <View style={s.row}>
          {(Object.keys(bodies) as Vehicle['body'][]).map((key) => (
            <Pressable
              key={key}
              accessibilityRole="radio"
              accessibilityState={{ checked: body === key }}
              style={(p) => [
                s.flex,
                s.stack,
                {
                  paddingVertical: 12,
                  alignItems: 'center',
                  borderRadius: 16,
                  backgroundColor: c.panel,
                  borderWidth: 2,
                  borderColor: body === key ? c.accent : c.panel,
                },
                pressed(p),
              ]}
              onPress={() => setBody(key)}
            >
              <Image source={cars[key]} resizeMode="contain" style={{ width: '90%', height: 42 }} />
              <Txt kind="small">{bodies[key]}</Txt>
            </Pressable>
          ))}
        </View>
      )}
      <Field
        label="Depo kapasitesi (L)"
        placeholder="Örn. 50"
        keyboardType="decimal-pad"
        value={tank}
        onChangeText={setTank}
      />
      <Field
        label="Ortalama tüketim (L/100 km)"
        placeholder="Örn. 6,5"
        keyboardType="decimal-pad"
        value={rate}
        onChangeText={setRate}
      />
      <Field
        label="Göstergedeki yakıt (%)"
        placeholder="Örn. 50"
        keyboardType="decimal-pad"
        value={level}
        onChangeText={setLevel}
      />
      <ErrorText message={error} />
      <Button title="Devam et" onPress={next} />
    </Page>
  );
}
