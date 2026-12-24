import { Text, VStack } from '@expo/ui/swift-ui';
import { containerBackground, font } from '@expo/ui/swift-ui/modifiers';
import { createWidget } from 'expo-widgets';
import { PlatformColor } from 'react-native';

import { snapshot } from './snapshot';
export type FuelWidgetProps = ReturnType<typeof snapshot>;

const FuelWidget = (props: FuelWidgetProps) => {
  'widget';
  return (
    <VStack modifiers={[containerBackground(PlatformColor('systemBackground'), 'widget')]}>
      <Text modifiers={[font({ weight: 'bold', size: 14 })]}>{props.name}</Text>
      <Text modifiers={[font({ weight: 'bold', size: 26 })]}>{props.range}</Text>
      <Text modifiers={[font({ size: 14 })]}>{props.remaining}</Text>
      <Text modifiers={[font({ size: 12 })]}>{props.last}</Text>
    </VStack>
  );
};

export default createWidget('FuelWidget', FuelWidget, snapshot(null));
