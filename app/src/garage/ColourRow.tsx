import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useColors } from '../screens/colors';
import { red } from './garage';
import { t } from '../i18n';

export const COLOURS = [
  ['Siyah', '#17191e'],
  ['Beyaz', '#f6f5ef'],
  ['Gümüş', '#a6b0bb'],
  ['Kırmızı', red],
  ['Mavi', '#225297'],
  ['Yeşil', '#145646'],
  ['Mor', '#7927da'],
] as const;

const presetName = (color: string) => COLOURS.find(([, hex]) => hex === color.toLowerCase())?.[0];
export const colourName = (color: string) => t(presetName(color) ?? 'Özel ton');

const SIZE = 30;
const WEDGES = 12;
/** The point on the swatch's edge after so many wedges. */
const rim = (i: number) => {
  const angle = (i / WEDGES) * Math.PI * 2;
  return `${SIZE / 2 + (Math.cos(angle) * SIZE) / 2} ${SIZE / 2 + (Math.sin(angle) * SIZE) / 2}`;
};

/** All hues around a circle, for "Başka ton". */
function Rainbow() {
  return (
    <Svg width={SIZE} height={SIZE}>
      {Array.from({ length: WEDGES }, (_, i) => (
        <Path
          key={i}
          d={`M${SIZE / 2} ${SIZE / 2}L${rim(i)}A${SIZE / 2} ${SIZE / 2} 0 0 1 ${rim(i + 1)}Z`}
          fill={`hsl(${(i * 360) / WEDGES}, 100%, 50%)`}
        />
      ))}
    </Svg>
  );
}

/** The seven colours and "Başka ton". */
export function ColourRow({
  color,
  onChange,
  onOther,
}: {
  color: string;
  onChange: (color: string) => void;
  onOther: () => void;
}) {
  const c = useColors();
  const swatch = (name: string, checked: boolean, onPress: () => void, hex?: string) => (
    <Pressable
      key={name}
      accessibilityRole="radio"
      accessibilityLabel={name}
      accessibilityState={{ checked }}
      onPress={onPress}
      style={s.target}
    >
      <View style={[s.ring, { borderColor: checked ? c.accent : 'transparent' }]}>
        {hex ? (
          // The outline shows black on the dark theme.
          <View style={[s.dot, { backgroundColor: hex, borderColor: c.muted }]} />
        ) : (
          <Rainbow />
        )}
      </View>
    </Pressable>
  );
  return (
    <View style={{ gap: 6 }}>
      <Text style={[s.name, { color: c.text }]}>{colourName(color)}</Text>
      <View style={s.row}>
        {COLOURS.map(([name, hex]) =>
          swatch(t(name), color.toLowerCase() === hex, () => onChange(hex), hex),
        )}
        {swatch(t('Başka ton'), !presetName(color), onOther)}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  name: { textAlign: 'center', fontWeight: '600', fontSize: 16 },
  // All eight share one row, also where each gets a little less than 44 points of width.
  row: { flexDirection: 'row', alignSelf: 'stretch' },
  target: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center' },
  ring: { padding: 3, borderRadius: 22, borderWidth: 2 },
  dot: { width: SIZE, height: SIZE, borderRadius: SIZE / 2, borderWidth: 1 },
});
