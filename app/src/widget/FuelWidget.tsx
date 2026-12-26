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
  lineLimit,
  minimumScaleFactor,
  monospacedDigit,
  multilineTextAlignment,
  opacity,
  padding,
  resizable,
  scaleEffect,
  widgetAccentedRenderingMode,
  widgetURL,
} from '@expo/ui/swift-ui/modifiers';
import { createWidget, type WidgetEnvironment } from 'expo-widgets';
import type { CarImages } from './pictures';
import { NO_CAR, type WidgetContent } from './widgetContent';

/** Without images there is no car. */
export type FuelWidgetProps =
  (WidgetContent & { images: CarImages }) | (typeof NO_CAR & { images?: never });

/**
 * The widget of the approved prototype: the car is the gauge. It runs outside the app, so it can
 * only use its props, and everything else it needs is inside the function.
 */
const FuelWidget = (props: FuelWidgetProps, environment: WidgetEnvironment) => {
  'widget';
  const dark = environment.colorScheme === 'dark';
  const small = environment.widgetFamily === 'systemSmall';
  // Copies of the colours in screens/colors.ts, which can't be imported here. Change both.
  const ink = dark ? '#f1f5fa' : '#121a24';
  const muted = dark ? '#a3b0c1' : '#4e5c6d';
  const amber = dark ? '#f5ab3d' : '#a85a00';
  const blue = dark ? '#3fa4ff' : '#0a63d6';
  const background = containerBackground(dark ? '#12171f' : '#e8edf3', 'widget');

  // A tap opens the app on the main screen. The URL names no car, so the app keeps the one it has.
  const tap = widgetURL('com.altanesmer.benzin://');

  // No car, nothing was sent yet, or what is stored is from an older version of the app.
  // iOS can also draw its placeholder without any props.
  if (!props?.images) {
    return (
      <Text
        modifiers={[
          font({ size: 15 }),
          foregroundStyle(ink),
          multilineTextAlignment('center'),
          background,
          tap,
        ]}>
        {/* NO_CAR's text, which is here again for when there are no props. */}
        {props?.label || 'Aracını eklemek için aç'}
      </Text>
    );
  }

  const fill = { maxWidth: 1000, maxHeight: 1000 };
  // A four-digit range reaches under a full-width car on the smaller iPhones' medium widget.
  const width = small ? 128 : props.range.length > 5 ? 116 : 158;
  const height = width * props.images.aspect;
  // On a tinted home screen grey and colour look alike, so only the strength tells them apart.
  const faint = environment.widgetRenderingMode === 'accented' ? 0.35 : 1;
  // The pictures stay pictures on a tinted home screen, instead of turning into flat shapes.
  const picture = [
    resizable(),
    widgetAccentedRenderingMode('accentedDesaturated'),
    frame({ width, height }),
  ];
  // From 1.000 km the range has a dot and six characters, which the small widget must still hold.
  const size = small ? (props.range.length > 5 ? 24 : 33) : 38;
  // Stretched like the main screen's digits. Stretching takes no room by itself, so make it.
  const room = props.range.length * size * 0.06;

  // The smaller iPhones' small widget is too narrow for the longest texts at their own size.
  const oneLine = [lineLimit(1), minimumScaleFactor(0.8)];

  const percent = (
    <Text
      modifiers={[font({ size: 15, weight: 'bold' }), foregroundStyle(props.low ? amber : blue)]}>
      {props.percent}
    </Text>
  );
  const updated = (
    <Text modifiers={[font({ size: 12 }), foregroundStyle(muted), ...oneLine]}>
      {small ? props.stamp : props.updated}
    </Text>
  );

  return (
    <ZStack
      alignment="topTrailing"
      modifiers={[
        frame(fill),
        background,
        tap,
        accessibilityElement('ignore'),
        accessibilityLabel(props.label),
      ]}>
      <VStack modifiers={[padding({ top: small ? 0 : 28 })]}>
        <ZStack alignment="bottom">
          <Image
            uiImage={dark ? props.images.emptyDark : props.images.emptyLight}
            modifiers={[...picture, opacity(faint)]}
          />
          {props.level > 0 ? (
            <Image
              uiImage={
                props.low ? props.images.low : props.images[dark ? 'fullDark' : 'fullLight']
              }
              modifiers={[
                ...picture,
                frame({ height: height * props.level, alignment: 'bottom' }),
                clipped(),
              ]}
            />
          ) : null}
        </ZStack>
      </VStack>
      <VStack
        alignment="leading"
        spacing={0}
        modifiers={[frame({ ...fill, alignment: 'leading' })]}>
        {small ? null : (
          <Text modifiers={[font({ size: 15, weight: 'semibold' }), foregroundStyle(ink)]}>
            {props.name}
          </Text>
        )}
        <Spacer />
        {props.note ? (
          <Text
            modifiers={[
              font({ size: small ? 13 : 15, weight: 'medium' }),
              foregroundStyle(ink),
              ...oneLine,
            ]}>
            {props.note}
          </Text>
        ) : null}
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
                fixedSize(),
              ]}>
              km
            </Text>
          </HStack>
        ) : null}
        {!props.range ? null : small && props.stamp.length > 11 ? (
          // A date is too wide to stand beside the percentage here.
          <VStack alignment="leading" spacing={0}>
            {percent}
            {updated}
          </VStack>
        ) : (
          <HStack alignment="lastTextBaseline" spacing={small ? 8 : 12}>
            {percent}
            {updated}
          </HStack>
        )}
      </VStack>
    </ZStack>
  );
};

export default createWidget('FuelWidget', FuelWidget, NO_CAR);
