import { Image, View, type ImageSourcePropType } from 'react-native';

/** Beyond this angle in one frame, in radians, the wheel is blurred by its own turning. */
const FAST = 0.15;
const BLUR = [
  { back: 0, opacity: 1 },
  { back: 0.5, opacity: 0.5 },
  { back: 1, opacity: 0.33 },
];

/**
 * One wheel of a car's picture, turning. A circle is laid over the wheel's ellipse, turned inside
 * that shape, and the picture in it is laid back, so that at angle 0 nothing differs.
 */
export function TurningWheel({
  source,
  picture,
  hub,
  radius: r,
  shape: { turn, scaleX, scaleY, back },
  angle,
  sweep,
}: {
  source: ImageSourcePropType;
  /** The size the whole picture is drawn at. */
  picture: { width: number; height: number };
  hub: { x: number; y: number };
  radius: number;
  /** From the circle to the ellipse, as wheelTransform gives it. */
  shape: { turn: number; scaleX: number; scaleY: number; back: number };
  /** How far it has turned, clockwise as seen. */
  angle: number;
  /** How far it turns in a 60th of a second. */
  sweep: number;
}) {
  // The copies stay when the wheel is slow, so that no picture is decoded again.
  const fast = Math.abs(sweep) > FAST;
  return BLUR.map((copy) => (
    <View
      key={copy.back}
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: hub.x - r,
        top: hub.y - r,
        width: 2 * r,
        height: 2 * r,
        borderRadius: r,
        overflow: 'hidden',
        opacity: fast || copy.back === 0 ? copy.opacity : 0,
        transform: [
          { rotate: turn + 'rad' },
          { scaleX },
          { scaleY },
          { rotate: back + angle - copy.back * sweep + 'rad' },
        ],
      }}
    >
      <Image
        accessible={false}
        source={source}
        style={{
          position: 'absolute',
          left: r - hub.x,
          top: r - hub.y,
          width: picture.width,
          height: picture.height,
          transformOrigin: [hub.x, hub.y, 0],
          transform: [
            { rotate: -back + 'rad' },
            { scaleX: 1 / scaleX },
            { scaleY: 1 / scaleY },
            { rotate: -turn + 'rad' },
          ],
        }}
      />
    </View>
  ));
}
