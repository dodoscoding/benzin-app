import { Text, VStack, Image, ProgressView } from '@expo/ui/swift-ui';
import {
  containerBackground,
  font,
  resizable,
  frame,
  aspectRatio,
  tint,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget } from 'expo-widgets';
import { PlatformColor } from 'react-native';

import { snapshot } from './snapshot';
export type FuelWidgetProps = ReturnType<typeof snapshot>;

const FuelWidget = (props: FuelWidgetProps) => {
  'widget';
  return (
    <VStack modifiers={[containerBackground(PlatformColor('systemBackground'), 'widget')]}>
      <Text modifiers={[font({ weight: 'bold', size: 14 })]}>{props.name}</Text>
      {props.photo ? (
        <Image
          uiImage={props.photo}
          modifiers={[resizable(), aspectRatio({ contentMode: 'fit' }), frame({ height: 56 })]}
        />
      ) : null}
      <ProgressView
        value={Number(props.fraction)}
        modifiers={[tint(props.low ? '#f5ab3d' : '#3fa4ff')]}
      />
      <Text modifiers={[font({ weight: 'bold', size: 17 })]}>
        {props.percent} {props.range}
      </Text>
      <Text modifiers={[font({ size: 14 })]}>{props.remaining}</Text>
    </VStack>
  );
};

export default createWidget('FuelWidget', FuelWidget, snapshot(null));
