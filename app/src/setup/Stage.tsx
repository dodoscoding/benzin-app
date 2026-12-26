import { Image, useWindowDimensions, View } from 'react-native';
import type { BodyType } from '../db/rules';
import type { Finish } from '../garage/garage';
import { GarageImage } from '../garage/GarageScreen';
import { useColors } from '../screens/colors';
import { DRAWINGS } from '../screens/TutorialRoad';
import { mix } from './ui';
import { Wash } from './Wash';
import { t } from '../i18n';

/** The car's size on its stage. The last step's is lowest, so that the fuel level is in view. */
export type StageSize = 'small' | 'large' | 'low';
const HEIGHTS = { small: 168, large: 266, low: 132 };

export function CarPicture({
  finish,
  bodyType,
  name,
  height,
  onFailed,
  onShown,
}: {
  onShown?: () => void;
  /** The photo couldn't be loaded, so the drawing stands in. */
  onFailed?: () => void;
  /** Without it the body type is drawn. */
  finish?: Finish;
  bodyType: BodyType;
  name: string;
  height: number;
}) {
  const { width } = useWindowDimensions();
  const size = { width: Math.min(width, height * 1.5), height, maxHeight: height };
  const centred = { ...size, alignSelf: 'center' as const };
  const drawing = (
    <Image
      accessibilityLabel={t('{model} çizimi', { model: name })}
      source={DRAWINGS[bodyType].source}
      resizeMode="contain"
      style={centred}
    />
  );
  if (!finish) return drawing;
  return (
    <GarageImage
      key={finish.id}
      finish={finish}
      style={centred}
      fallback={drawing}
      onFailed={onFailed}
      onShown={onShown}
    />
  );
}

/** A band as wide as the screen, tinted with the car's colour, with the floor under its wheels. */
export function Stage({
  size,
  finish,
  drawn,
  bodyType,
  name,
  onFailed,
  onShown,
}: {
  onFailed?: () => void;
  onShown?: () => void;
  size: StageSize;
  finish?: Finish;
  /** The drawing is shown, also when the photo can't be loaded. It has no colour of its own. */
  drawn: boolean;
  bodyType: BodyType;
  name: string;
}) {
  const c = useColors();
  const colour = (!drawn && finish?.color) || '#8b98a8';
  const [top, bottom] = !drawn ? [0.2, 0.34] : [0.14, 0.24];
  return (
    <View style={{ marginHorizontal: -22 }}>
      <Wash top={mix(colour, c.bg, top)} bottom={mix(colour, c.bg, bottom)} to={0.74} />
      <CarPicture
        finish={finish}
        bodyType={bodyType}
        name={name}
        height={HEIGHTS[size]}
        onFailed={onFailed}
        onShown={onShown}
      />
    </View>
  );
}
