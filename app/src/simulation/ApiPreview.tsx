import { useEffect, useState } from 'react';
import { ActivityIndicator, Button, View } from 'react-native';
import { memorySource } from '../fuel/historySource';
import { CarScreens } from '../screens/CarScreens';
import { createClient, type Snapshot } from './api';

const photos = [
  { id: 'bmw-3-series-sedan-2023', color: '#235990' },
  { id: 'mercedes-benz-c-class-2024', color: '#90969b' },
  { id: 'mazda-3-2025', color: '#b31b28' },
];

function sourceFor({ model, ml }: Snapshot['cars'][number]) {
  return memorySource({
    car: {
      name: model.name,
      bodyType: 'sedan',
      tankLitres: model.capacity,
      averageConsumption: model.average,
    },
    trips: [],
    fillUps: [],
    odometerReadings: [],
    levelReadings: [{ time: Date.now(), level: ml / (1000 * model.capacity) }],
  });
}

export function ApiPreview({ onExit }: { onExit: () => void }) {
  const [id, select] = useState(1);
  const [attempt, retry] = useState(0);
  const [failed, fail] = useState(false);
  const [fleet, setFleet] =
    useState<{ id: number; name: string; source: ReturnType<typeof sourceFor> }[]>();
  useEffect(() => {
    const controller = new AbortController();
    const client = createClient();
    const timer = setTimeout(() => controller.abort(), 8000);
    let active = true;
    client
      .sync(controller.signal)
      .then(({ snapshot }) => {
        if (active)
          setFleet(
            snapshot.cars.map((car, index) => ({
              id: index + 1,
              name: car.model.name,
              source: sourceFor(car),
            })),
          );
      })
      .catch(() => {
        if (active) fail(true);
      })
      .finally(() => {
        clearTimeout(timer);
        void client.disconnect(new AbortController().signal)?.catch(() => {});
      });
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [attempt]);
  if (!fleet)
    return (
      <View style={{ flex: 1, justifyContent: 'center' }}>
        {failed ? (
          <Button
            title="Yerel sunucuya yeniden bağlan"
            onPress={() => {
              fail(false);
              retry(attempt + 1);
            }}
          />
        ) : (
          <ActivityIndicator />
        )}
        <Button title="Testten çık" onPress={onExit} />
      </View>
    );
  return (
    <CarScreens
      key={id}
      source={fleet[id - 1].source}
      activeId={id}
      previewFinish={photos[id - 1]}
      vehicles={fleet}
      onSwitch={select}
      onExit={onExit}
    />
  );
}
