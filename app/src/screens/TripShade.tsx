import { StyleSheet } from 'react-native';
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

/** Where it begins to give way to the photo, and where nothing of it is left, as parts of the width. */
const FROM = 0.34;
const TO = 0.68;
/** How much is left on the way there: slow at both ends, so that no edge shows. */
const LEFT = [1, 0.96, 0.84, 0.68, 0.5, 0.32, 0.16, 0.04, 0];

/** The colour under the texts of a trip's card, which goes over into the photo at its right. */
export function TripShade({
  name,
  colours: [high, middle, low],
  strength = 1,
  whole = false,
  width,
  height,
}: {
  /** Of its own, as a browser would share it between all pictures. */
  name: string;
  colours: readonly [string, string, string];
  /** Less than 1 leaves something of the photo under the texts. */
  strength?: number;
  /** There is no photo. */
  whole?: boolean;
  width: number;
  height: number;
}) {
  const stops: [offset: number, color: string, opacity: number][] = [
    [0, high, strength],
    ...LEFT.map((left, i): [number, string, number] => [
      FROM + ((TO - FROM) * i) / (LEFT.length - 1),
      middle,
      whole ? 1 : strength * left,
    ]),
  ];
  return (
    <Svg width={width} height={height} pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Defs>
        <LinearGradient id={'way' + name} x1="0" y1="0" x2="1" y2="0.12">
          {stops.map(([offset, color, opacity]) => (
            <Stop key={offset} offset={offset} stopColor={color} stopOpacity={opacity} />
          ))}
        </LinearGradient>
        <RadialGradient id={'low' + name} cx="0" cy="1.1" rx="0.75" ry="0.8" fx="0" fy="1.1">
          <Stop offset="0" stopColor={low} stopOpacity={0.7 * strength} />
          <Stop offset="1" stopColor={low} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={width} height={height} fill={`url(#way${name})`} />
      <Rect width={width} height={height} fill={`url(#low${name})`} />
    </Svg>
  );
}
