import { StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import type { BodyType } from '../db/rules';
import { placeIcon } from '../places/placeIcon';
import { useColors } from '../screens/colors';
import { Icon } from '../screens/MainScreen';
import { Txt } from '../screens/tripParts';
import { t } from '../i18n';
import { TopCar } from '../weather/TopCar';
import { dialShare, kmh } from './driving';
import type { Spot, SpotKind } from './spots';

/** With white on them, the same in both themes. */
export const KIND_COLORS: Record<SpotKind, string> = {
  station: '#0a6fe8',
  repair: '#d9660a',
  parking: '#5e5ce6',
  own: '#0c8472',
  car: '#121a24',
};
export const ON_COLOR = '#ffffff';

export const iconOf = ({ kind, place }: Pick<Spot, 'kind' | 'place'>) => {
  if (kind === 'own') return placeIcon(place?.kind ?? 'other', place?.icon);
  return (
    {
      station: 'pump',
      repair: 'wrench',
      parking: 'parking',
      car: 'car',
    } as const
  )[kind];
};

/** The driver's car, as it is drawn from above. */
export type CarLook = { color: string; bodyType: BodyType };

const PILL = 34;
/** The distance beside a mark is as wide as its text, which a map has to know before it is drawn. */
const pillWidth = (label: string) => PILL + 14 + label.length * 8;
const PIN = { width: 64, height: 94, tip: 78 };
const CAR = 100;

/** From the middle of a mark to the place it stands for. */
export function markOffset(spot: Spot, chosen: boolean, label?: string) {
  if (spot.kind === 'car') return { x: 0, y: 0 };
  if (chosen) return { x: 0, y: PIN.height / 2 - PIN.tip };
  return { x: label ? (pillWidth(label) - PILL) / 2 : 0, y: 0 };
}

/** The driver's car, a small round mark, one with its distance, or a large pin for the chosen one. */
export function SpotMark({
  spot,
  chosen,
  label,
  look,
  far,
}: {
  spot: Spot;
  chosen: boolean;
  label?: string;
  look: CarLook;
  /** Seen from far out, where the car drawn from above would cover the streets around it. */
  far: boolean;
}) {
  const c = useColors();
  const color = KIND_COLORS[spot.kind];
  if (spot.kind === 'car' && !far) return <ParkedCar look={look} />;
  if (chosen && spot.kind !== 'car')
    return (
      <View style={{ width: PIN.width, height: PIN.height }}>
        <Svg width={PIN.width} height={PIN.height}>
          <Ellipse
            cx={PIN.width / 2}
            cy={PIN.tip}
            rx={29}
            ry={14}
            fill={color}
            fillOpacity={0.3}
            stroke={color}
            strokeOpacity={0.7}
            strokeWidth={2}
          />
          {/* The pin of the trips' maps, larger. */}
          <Path
            d="M32 77C27.7 59.5 6 50 6 28.5a26 26 0 0 1 52 0C58 50 36.3 59.5 32 77Z"
            fill={color}
            stroke={ON_COLOR}
            strokeWidth={3}
          />
        </Svg>
        <View style={s.head}>
          <Icon name={iconOf(spot)} color={ON_COLOR} size={30} weight={2} />
        </View>
      </View>
    );
  if (label)
    return (
      <View style={[s.pill, { width: pillWidth(label), backgroundColor: c.panel }]}>
        <View style={[s.pillIcon, { backgroundColor: color }]}>
          <Icon name={iconOf(spot)} color={ON_COLOR} size={16} weight={2.3} />
        </View>
        <Txt color={c.text} allowFontScaling={false} numberOfLines={1} style={s.label}>
          {label}
        </Txt>
      </View>
    );
  const small = spot.kind === 'repair' || spot.kind === 'parking';
  return (
    <View style={[s.mark, small && s.small, { backgroundColor: color }]}>
      <Icon name={iconOf(spot)} color={ON_COLOR} size={small ? 14 : 17} weight={2.3} />
    </View>
  );
}

function ParkedCar({ look }: { look: CarLook }) {
  return (
    <View style={s.parked}>
      <Glow size={CAR} />
      <TopCar {...look} width={25} />
    </View>
  );
}

function Glow({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id="glow" cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={KIND_COLORS.station} stopOpacity={0.6} />
          <Stop offset="0.6" stopColor={KIND_COLORS.station} stopOpacity={0.25} />
          <Stop offset="1" stopColor={KIND_COLORS.station} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={size / 2} cy={size / 2} r={size / 2} fill="url(#glow)" />
    </Svg>
  );
}

const AURA = 210;
const BEAM = { width: 150, height: 180 };
const DRIVEN = 48;

/** The driver's own car on the tilted map, with its lights on the road ahead. The map turns under it. */
export function DrivenCar({ x, y, look }: { x: number; y: number; look: CarLook }) {
  return (
    <View
      pointerEvents="none"
      accessible={false}
      style={[s.driven, { left: x - AURA / 2, top: y - AURA / 2 }]}
    >
      <Glow size={AURA} />
      <Svg width={BEAM.width} height={BEAM.height} style={s.beam}>
        <Defs>
          <LinearGradient id="beam" x1="0" y1="1" x2="0" y2="0">
            <Stop offset="0" stopColor="#cfe7ff" stopOpacity={0.6} />
            <Stop offset="0.86" stopColor="#cfe7ff" stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Path d="M61 180 L4 14 Q75 -10 146 14 L89 180Z" fill="url(#beam)" />
      </Svg>
      <TopCar {...look} width={DRIVEN} />
    </View>
  );
}

const DIAL = 124;
const ROUND = 2 * Math.PI * 54;
/** Open at the bottom, as in a car. */
const SWEEP = 0.75;

/** The speed, as a number inside a dial. */
export function Dial({ speed }: { speed: number }) {
  const c = useColors();
  const arc = (share: number, color: string) => (
    <Circle
      cx={DIAL / 2}
      cy={DIAL / 2}
      r={54}
      fill="none"
      stroke={color}
      strokeWidth={9}
      strokeLinecap="round"
      strokeDasharray={[ROUND * SWEEP * share, ROUND]}
      transform={`rotate(135 ${DIAL / 2} ${DIAL / 2})`}
    />
  );
  return (
    <View accessible style={s.dial}>
      <Svg width={DIAL} height={DIAL} style={StyleSheet.absoluteFill}>
        {arc(1, c.line)}
        {dialShare(speed) > 0 && arc(dialShare(speed), c.accent)}
      </Svg>
      <Txt kind="heading" color={c.text} allowFontScaling={false} style={s.speed}>
        {kmh(speed)}
      </Txt>
      <Txt kind="small" color={c.muted} allowFontScaling={false}>
        {t('km/sa')}
      </Txt>
    </View>
  );
}

/** Behind the clock, which white is written in over the pictures from above. */
export function TopShade() {
  return (
    <Svg pointerEvents="none" width="100%" height={150} style={s.shade}>
      <Defs>
        <LinearGradient id="shade" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#000" stopOpacity={0.6} />
          <Stop offset="1" stopColor="#000" stopOpacity={0} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill="url(#shade)" />
    </Svg>
  );
}

const s = StyleSheet.create({
  mark: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: ON_COLOR,
    alignItems: 'center',
    justifyContent: 'center',
  },
  small: { width: 27, height: 27, borderRadius: 13.5 },
  head: { position: 'absolute', top: 14, left: 0, right: 0, alignItems: 'center' },
  pill: {
    height: PILL,
    borderRadius: PILL / 2,
    paddingHorizontal: 4,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  pillIcon: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
    flexShrink: 0,
    fontVariant: ['tabular-nums'],
  },
  parked: { width: CAR, height: CAR, alignItems: 'center', justifyContent: 'center' },
  driven: {
    position: 'absolute',
    width: AURA,
    height: AURA,
    alignItems: 'center',
    justifyContent: 'center',
  },
  beam: {
    position: 'absolute',
    left: (AURA - BEAM.width) / 2,
    // Its lower end is at the lamps.
    top: AURA / 2 - DRIVEN * 1.03 + 6 - BEAM.height,
  },
  dial: { width: DIAL, height: DIAL, alignItems: 'center', justifyContent: 'center' },
  speed: { fontSize: 44, lineHeight: 48, fontVariant: ['tabular-nums'] },
  shade: { position: 'absolute', top: 0, left: 0, right: 0 },
});
