import { Text, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import type { Fuel } from 'fuel-engine';
import { number } from './trips';
import { useColors } from './colors';
import { arc, arcLength, dialPlaces } from './dial';

export function FuelDial({ fuel, tankLitres }: { fuel: Fuel | null; tankLitres: number }) {
  const c = useColors();
  const color = fuel?.lowFuel ? c.amber : c.accent;
  const places = dialPlaces(fuel, tankLitres);
  return (
    <View
      style={{
        alignSelf: 'center',
        width: '100%',
        maxWidth: 322,
        aspectRatio: 1.2,
        marginTop: 6,
      }}
    >
      <Svg width="100%" height="100%" viewBox="0 0 300 250" fill="none">
        <Path d={arc} stroke={c.line} strokeWidth={13} />
        {places && (
          <>
            <Path
              d={arc}
              stroke={color}
              strokeWidth={13}
              opacity={0.45}
              strokeDasharray={[places.faded, arcLength]}
            />
            <Path
              d={arc}
              stroke={color}
              strokeWidth={13}
              strokeDasharray={[places.solid, arcLength]}
            />
          </>
        )}
        <Path
          d="M57 224 A116 116 0 1 1 243 224"
          stroke={c.muted}
          strokeWidth={6}
          strokeDasharray={[2.57, 10.23]}
        />
        {places && <Line {...places.mark} stroke={c.text} strokeWidth={4} />}
      </Svg>
      {fuel && (
        <>
          <View
            style={{
              position: 'absolute',
              top: '36%',
              width: '85%',
              alignSelf: 'center',
              alignItems: 'center',
            }}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.1}
              style={{
                fontSize: 54,
                fontWeight: '600',
                color: fuel.lowFuel ? color : c.text,
                letterSpacing: -2,
                transform: [{ scaleX: 1.16 }],
                fontVariant: ['tabular-nums'],
              }}
            >
              ~{number(fuel.rangeKm)}
              <Text style={{ fontSize: 17, letterSpacing: 0 }}> km</Text>
            </Text>
            <Text style={[{ color, fontWeight: '600', fontSize: 20 }]}>
              %{Math.round((fuel.litres * 100) / tankLitres)}
            </Text>
          </View>
          <Text
            style={{
              position: 'absolute',
              bottom: 0,
              alignSelf: 'center',
              color: c.text,
              fontWeight: '600',
            }}
          >
            {number(fuel.litres, 1)} / {tankLitres} L
          </Text>
        </>
      )}
    </View>
  );
}
