import { Text, VStack } from '@expo/ui/swift-ui';
import { containerBackground, font } from '@expo/ui/swift-ui/modifiers';
import { createWidget } from 'expo-widgets';
import { PlatformColor } from 'react-native';

export type FuelWidgetProps = { trips: number; lastKm: string; sentAt: string };

const FuelWidget = (props: FuelWidgetProps) => {
  'widget';
  return (
    <VStack modifiers={[containerBackground(PlatformColor('systemBackground'), 'widget')]}>
      <Text modifiers={[font({ weight: 'bold', size: 28 })]}>{props.trips}</Text>
      <Text modifiers={[font({ size: 14 })]}>yolculuk</Text>
      <Text modifiers={[font({ size: 14 })]}>Son: {props.lastKm} km</Text>
      <Text modifiers={[font({ size: 12 })]}>Güncelleme: {props.sentAt}</Text>
    </VStack>
  );
};

export default createWidget('FuelWidget', FuelWidget, { trips: 0, lastKm: '-', sentAt: '-' });
