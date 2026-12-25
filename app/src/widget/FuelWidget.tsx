import { Text, VStack, HStack, Image, Spacer } from '@expo/ui/swift-ui';
import {
  containerBackground,
  font,
  frame,
  lineLimit,
  padding,
  resizable,
  foregroundStyle,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, createLiveActivity, type WidgetEnvironment } from 'expo-widgets';
import { PlatformColor } from 'react-native';

type Data = {
  name: string;
  photo: string;
  status: string;
  km: string;
  detail: string;
  connected: boolean;
};
const FuelWidget = (p: Data, env: WidgetEnvironment) => {
  'widget';
  if (env.widgetFamily === 'accessoryInline')
    return (
      <Text>
        {p.name} · {p.km}
      </Text>
    );
  if (env.widgetFamily === 'accessoryCircular')
    return (
      <VStack>
        <Image systemName={p.connected ? 'car.fill' : 'car'} size={16} />
        <Text modifiers={[font({ size: 10 }), lineLimit(1)]}>{p.km}</Text>
      </VStack>
    );
  if (env.widgetFamily === 'accessoryRectangular')
    return (
      <VStack alignment="leading" spacing={2}>
        <Text modifiers={[font({ weight: 'bold', size: 14 }), lineLimit(1)]}>{p.name}</Text>
        <Text modifiers={[font({ size: 12 })]}>
          {p.status} · {p.km}
        </Text>
        <Text modifiers={[font({ size: 11 })]}>{p.detail}</Text>
      </VStack>
    );
  const wide = env.widgetFamily === 'systemMedium';
  return (
    <HStack modifiers={[containerBackground(PlatformColor('systemBackground'), 'widget')]}>
      <VStack alignment="leading" spacing={4}>
        <Text
          modifiers={[
            font({ size: 12, weight: 'bold' }),
            foregroundStyle(p.connected ? '#16a581' : '#888888'),
          ]}
        >
          {p.status}
        </Text>
        <Text modifiers={[font({ size: 16, weight: 'bold' }), lineLimit(2)]}>{p.name}</Text>
        <Text modifiers={[font({ size: 22, weight: 'bold' })]}>{p.km}</Text>
        <Text modifiers={[font({ size: 11 })]}>{p.detail}</Text>
      </VStack>
      {wide && p.photo ? (
        <Image uiImage={p.photo} modifiers={[resizable(), frame({ width: 132, height: 88 })]} />
      ) : null}
    </HStack>
  );
};
export default createWidget('FuelWidget', FuelWidget, {
  name: 'Garajdan araç seç',
  photo: '',
  status: 'Benzin',
  km: '— km',
  detail: '',
  connected: false,
});

export const drive = createLiveActivity('BenzinDrive', (p: Data) => {
  'widget';
  return {
    banner: (
      <HStack modifiers={[padding({ all: 16 })]}>
        <VStack alignment="leading" spacing={5}>
          <Text modifiers={[font({ size: 12, weight: 'bold' }), foregroundStyle('#16a581')]}>
            {p.status}
          </Text>
          <Text modifiers={[font({ size: 17, weight: 'bold' }), lineLimit(2)]}>{p.name}</Text>
          <Text modifiers={[font({ size: 22, weight: 'bold' })]}>{p.km}</Text>
          <Text modifiers={[font({ size: 12 })]}>{p.detail}</Text>
        </VStack>
        <Spacer />
        {p.photo ? (
          <Image uiImage={p.photo} modifiers={[resizable(), frame({ width: 126, height: 84 })]} />
        ) : (
          <Image systemName="car.fill" size={36} />
        )}
      </HStack>
    ),
    compactLeading: <Image systemName="car.fill" size={16} />,
    compactTrailing: <Text>{p.km}</Text>,
    minimal: <Image systemName="car.fill" />,
    expandedCenter: <Text>{p.name}</Text>,
    expandedBottom: (
      <Text>
        {p.km} · {p.detail}
      </Text>
    ),
  };
});
