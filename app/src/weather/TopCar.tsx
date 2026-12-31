import Svg, { ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { BodyType } from '../db/rules';

const BODY =
  'M100 8 C128 8 152 13 162 30 C170 44 172 66 172 92 L173 300 C173 340 171 372 163 388 C154 402 128 406 100 406 C72 406 46 402 37 388 C29 372 27 340 27 300 L28 92 C28 66 30 44 38 30 C48 13 72 8 100 8 Z';

/** The light grey of a car without a chosen colour. */
export const NO_COLOUR = '#8d99a6';

/** Where the cabin ends: a sedan has a boot behind it, the others are glass and roof to the tail. */
const cabins: Record<BodyType, { roof: number; glass: number }> = {
  sedan: { roof: 282, glass: 326 },
  hatchback: { roof: 332, glass: 374 },
  suv: { roof: 348, glass: 382 },
};

/** The car from above, the front up. Our own drawing, in the car's colour. */
export function TopCar({ color, bodyType, width }: { color: string; bodyType: BodyType; width: number }) {
  const { roof, glass } = cabins[bodyType];
  const side = (roof + 150) / 2;
  return (
    <Svg width={width} height={width * 2.07} viewBox="0 0 200 414">
      <Defs>
        <LinearGradient id="shade" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#000" stopOpacity="0.5" />
          <Stop offset="0.16" stopColor="#000" stopOpacity="0.12" />
          <Stop offset="0.36" stopColor="#fff" stopOpacity="0.2" />
          <Stop offset="0.64" stopColor="#fff" stopOpacity="0.12" />
          <Stop offset="0.84" stopColor="#000" stopOpacity="0.14" />
          <Stop offset="1" stopColor="#000" stopOpacity="0.5" />
        </LinearGradient>
        <LinearGradient id="ends" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#000" stopOpacity="0.4" />
          <Stop offset="0.09" stopColor="#000" stopOpacity="0" />
          <Stop offset="0.93" stopColor="#000" stopOpacity="0" />
          <Stop offset="1" stopColor="#000" stopOpacity="0.45" />
        </LinearGradient>
        <LinearGradient id="glass" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#3b4856" />
          <Stop offset="0.5" stopColor="#141a21" />
          <Stop offset="1" stopColor="#0b0f14" />
        </LinearGradient>
        <LinearGradient id="roof" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#fff" stopOpacity="0.3" />
          <Stop offset="1" stopColor="#fff" stopOpacity="0.02" />
        </LinearGradient>
        <ClipPath id="body">
          <Path d={BODY} />
        </ClipPath>
      </Defs>
      {[72, 296].map((y) =>
        [20, 162].map((x) => (
          <Rect key={x + ':' + y} x={x} y={y} width={18} height={56} rx={6} fill="#0c0f13" />
        )),
      )}
      {/* The mirrors. */}
      <Path d="M31 146 C20 146 10 151 9 158 C9 163 16 164 32 160 Z" fill={color} />
      <Path d="M169 146 C180 146 190 151 191 158 C191 163 184 164 168 160 Z" fill={color} />
      <Path d="M31 146 C20 146 10 151 9 158 C9 163 16 164 32 160 Z" fill="#000" opacity={0.35} />
      <Path d="M169 146 C180 146 190 151 191 158 C191 163 184 164 168 160 Z" fill="#000" opacity={0.35} />
      <Path d={BODY} fill={color} />
      <Path d={BODY} fill="url(#shade)" />
      <Path d={BODY} fill="url(#ends)" />
      <G clipPath="url(#body)">
        {/* The lamps, wrapped around the corners. */}
        <Path d="M36 36 C44 20 58 15 72 13 L70 21 C58 24 48 32 42 50 L33 56 Z" fill="#eef4fa" opacity={0.9} />
        <Path d="M164 36 C156 20 142 15 128 13 L130 21 C142 24 152 32 158 50 L167 56 Z" fill="#eef4fa" opacity={0.9} />
        <Path d="M33 372 C40 392 56 398 76 401 L76 394 C60 391 48 384 41 366 Z" fill="#c3202c" />
        <Path d="M167 372 C160 392 144 398 124 401 L124 394 C140 391 152 384 159 366 Z" fill="#c3202c" />
        <Path d="M76 12 C90 10 110 10 124 12 L120 19 C108 17 92 17 80 19 Z" fill="#0c0f13" opacity={0.75} />
      </G>
      {/* The bonnet's folds. */}
      <Path
        d="M62 26 C56 62 50 96 46 128 M138 26 C144 62 150 96 154 128"
        stroke="#000"
        strokeOpacity={0.22}
        strokeWidth={1.5}
        fill="none"
      />
      {bodyType === 'sedan' && (
        <Path
          d={`M50 ${glass + 8} C56 ${glass + 40} 58 386 60 392 M150 ${glass + 8} C144 ${glass + 40} 142 386 140 392`}
          stroke="#000"
          strokeOpacity={0.22}
          strokeWidth={1.5}
          fill="none"
        />
      )}
      {/* The windscreen, the side windows and the rear window. */}
      <Path
        d="M42 140 C62 124 138 124 158 140 L146 184 C128 176 72 176 54 184 Z"
        fill="url(#glass)"
      />
      <Path
        d={`M38 152 L50 190 L51 ${side} L51 ${roof - 4} L40 ${roof + 18} C36 ${side + 40} 35 190 38 152 Z`}
        fill="url(#glass)"
      />
      <Path
        d={`M162 152 L150 190 L149 ${side} L149 ${roof - 4} L160 ${roof + 18} C164 ${side + 40} 165 190 162 152 Z`}
        fill="url(#glass)"
      />
      <Path
        d={`M55 ${roof} C74 ${roof + 7} 126 ${roof + 7} 145 ${roof} L154 ${glass - 4} C136 ${glass + 8} 64 ${glass + 8} 46 ${glass - 4} Z`}
        fill="url(#glass)"
      />
      {/* The pillars between the doors. */}
      <Path
        d={`M36 ${side + 6} L51 ${side} M164 ${side + 6} L149 ${side}`}
        stroke={color}
        strokeWidth={4}
      />
      <Path
        d={`M58 190 C76 183 124 183 142 190 L142 ${roof - 5} C124 ${roof + 1} 76 ${roof + 1} 58 ${roof - 5} Z`}
        fill="url(#roof)"
      />
      <Path d={BODY} fill="none" stroke="#fff" strokeOpacity={0.16} strokeWidth={1.2} />
    </Svg>
  );
}
