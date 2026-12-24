import { HStack, Image, Spacer, Text, VStack, ZStack } from '@expo/ui/swift-ui';
import {
  accessibilityElement,
  accessibilityLabel,
  clipped,
  containerBackground,
  fixedSize,
  font,
  foregroundStyle,
  frame,
  monospacedDigit,
  opacity,
  padding,
  resizable,
  scaleEffect,
  widgetAccentedRenderingMode,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { CarPictures } from './pictures';
import type { WidgetContent } from './widgetContent';

export type FuelWidgetProps = WidgetContent & { car: CarPictures };

/**
 * The widget of the approved prototype: the car is the gauge. It runs outside the app, so it can
 * only use its props, and everything else it needs is inside the function.
 */
const FuelWidget = (props: FuelWidgetProps, environment: WidgetEnvironment) => {
  'widget';
  const dark = environment.colorScheme === 'dark';
  const small = environment.widgetFamily === 'systemSmall';
  const ink = dark ? '#f1f5fa' : '#121a24';
  const muted = dark ? '#a3b0c1' : '#4e5c6d';
  const amber = dark ? '#f5ab3d' : '#a85a00';
  const blue = dark ? '#3fa4ff' : '#0a63d6';
  const background = containerBackground(dark ? '#12171f' : '#e8edf3', 'widget');

  // Nothing was sent yet, or what is stored is from an older version of the app.
  if (!props.car) {
    return (
      <Text modifiers={[font({ size: 15 }), foregroundStyle(ink), background]}>Uygulamayı aç</Text>
    );
  }

  const fill = { maxWidth: 1000, maxHeight: 1000 };
  const width = small ? 128 : 158;
  const height = width * props.car.aspect;
  // On a tinted home screen grey and colour look alike, so only the strength tells them apart.
  const faint = environment.widgetRenderingMode === 'accented' ? 0.35 : 1;
  // The pictures stay pictures on a tinted home screen, instead of turning into flat shapes.
  const picture = [
    resizable(),
    widgetAccentedRenderingMode('accentedDesaturated'),
    frame({ width, height }),
  ];
  const size = small ? (props.range.length > 4 ? 28 : 33) : 38;
  // Stretched like the main screen's digits. Stretching takes no room by itself, so make it.
  const room = props.range.length * size * 0.06;

  return (
    <ZStack
      alignment="topTrailing"
      modifiers={[
        frame(fill),
        background,
        accessibilityElement('ignore'),
        accessibilityLabel(props.label),
      ]}>
      <VStack modifiers={[padding({ top: small ? 0 : 28 })]}>
        <ZStack alignment="bottom">
          <Image
            uiImage={dark ? props.car.emptyDark : props.car.emptyLight}
            modifiers={[...picture, opacity(faint)]}
          />
          {props.level > 0 ? (
            <Image
              uiImage={props.low ? props.car.low : dark ? props.car.fullDark : props.car.fullLight}
              modifiers={[
                ...picture,
                frame({ height: height * props.level, alignment: 'bottom' }),
                clipped(),
              ]}
            />
          ) : null}
        </ZStack>
      </VStack>
      <VStack alignment="leading" spacing={0} modifiers={[frame({ ...fill, alignment: 'leading' })]}>
        {small ? null : (
          <Text modifiers={[font({ size: 15, weight: 'semibold' }), foregroundStyle(ink)]}>
            {props.name}
          </Text>
        )}
        <Spacer />
        {props.range ? (
          <HStack alignment="lastTextBaseline" spacing={3}>
            <Text
              modifiers={[
                font({ size, weight: 'semibold' }),
                monospacedDigit(),
                foregroundStyle(props.low ? amber : ink),
                fixedSize(),
                scaleEffect({ x: 1.2, y: 1 }),
                padding({ horizontal: room }),
              ]}>
              {props.range}
            </Text>
            <Text
              modifiers={[
                font({ size: small ? 13 : 15, weight: 'medium' }),
                foregroundStyle(props.low ? amber : ink),
              ]}>
              km
            </Text>
          </HStack>
        ) : null}
        {props.range ? (
          <HStack alignment="lastTextBaseline" spacing={small ? 8 : 12}>
            <Text
              modifiers={[
                font({ size: 15, weight: 'bold' }),
                foregroundStyle(props.low ? amber : blue),
              ]}>
              {props.percent}
            </Text>
            <Text modifiers={[font({ size: 12 }), foregroundStyle(muted)]}>
              {small ? props.stamp : props.updated}
            </Text>
          </HStack>
        ) : null}
      </VStack>
    </ZStack>
  );
};

export default createWidget('FuelWidget', FuelWidget);
