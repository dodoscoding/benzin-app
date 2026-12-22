import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import Svg, { Path, Text, Rect, G, Defs, ClipPath, Circle } from 'react-native-svg';
import { useColors } from './colors';
import { number } from './trips';
import { createLiquid, HEIGHT, splash, step, wave } from './tank';

export function useReducedMotion() {
  const [reduced, setReduced] = useState<boolean>();
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((value) => {
      if (active) setReduced(value);
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {
      active = false;
      sub.remove();
    };
  }, []);
  return reduced;
}

export function TankBar({
  level,
  capacity,
  low,
  reduced,
}: {
  level: number;
  capacity: number;
  low: boolean;
  reduced?: boolean;
}) {
  const c = useColors();
  const fill = low ? c.amber : c.accent,
    onFill = low ? c.onAmber : c.onAccent;
  const target = Math.min(1, Math.max(0, level / capacity));
  const percent = Math.round(target * 100);
  const [width, setWidth] = useState(0);
  const [liquid] = useState(createLiquid);
  const lastX = useRef<number | null>(null);
  const [frame, setFrame] = useState({ front: '', back: '', bubbles: liquid.drops });
  useEffect(() => {
    if (!width || reduced !== false) return;
    let last = 0,
      raf = 0;
    const animate = (ms: number) => {
      if (!last) last = ms - 17;
      const steps = Math.min(6, Math.floor((ms - last) * 0.06));
      if (steps > 0) {
        last = steps === 6 ? ms : last + steps / 0.06;
        const t = ms / 1000;
        for (let i = steps - 1; i >= 0; i--) step(liquid, target, t - i / 60);
        setFrame({
          front: wave(liquid, width, t),
          back: wave(liquid, width, t, true),
          bubbles: liquid.drops.map(({ x, y, r }) => ({ x: x + Math.sin(y * 0.12) * 2, y, r })),
        });
      }
      if (liquid.fraction !== target || (target > 0 && target < 1))
        raf = requestAnimationFrame(animate);
    };
    raf = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(raf);
  }, [target, width, reduced, liquid]);

  const still = reduced !== false;
  const labelX = target < 0.3 ? width * target + 20 : 22;
  const marks = (color: string) => (
    <G fill={color}>
      {[0.25, 0.5, 0.75].map((q) => (
        <Rect
          key={q}
          x={width * q - 1}
          y={HEIGHT - (q === 0.5 ? 22 : 14)}
          width={2}
          height={q === 0.5 ? 22 : 14}
        />
      ))}
      <Text
        x={0}
        y={0}
        transform={'translate(' + labelX + ' 84) scale(1.22 1)'}
        fontWeight="600"
        fontSize={56}
      >
        {'%' + percent}
      </Text>
    </G>
  );
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={'Depo yüzde ' + percent + ' dolu, ' + number(level, 1) + ' litre'}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ height: HEIGHT, borderRadius: 38, overflow: 'hidden', backgroundColor: c.panel }}
      onPointerDown={({ nativeEvent: e }) => {
        if (still || target === 0 || target === 1) return;
        lastX.current = e.offsetX;
        splash(liquid, width, e.offsetX, e.offsetY, e.offsetX < liquid.fraction * width ? 5 : -5);
      }}
      onPointerMove={({ nativeEvent: e }) => {
        if (lastX.current === null || still) return;
        splash(
          liquid,
          width,
          e.offsetX,
          e.offsetY,
          Math.max(-7, Math.min(7, (e.offsetX - lastX.current) * 0.42)),
        );
        lastX.current = e.offsetX;
      }}
      onPointerLeave={() => {
        lastX.current = null;
      }}
      onPointerUp={() => {
        lastX.current = null;
      }}
      onPointerCancel={() => {
        lastX.current = null;
      }}
    >
      {width > 0 && (
        <Svg width={width} height={HEIGHT} pointerEvents="none">
          <Defs>
            <ClipPath id="liquid">
              {still ? (
                <Rect width={width * target} height={HEIGHT} />
              ) : (
                <Path d={frame.front || 'M0 0Z'} />
              )}
            </ClipPath>
          </Defs>
          {marks(c.text)}
          {!still && !!frame.back && <Path d={frame.back} fill={fill} opacity={0.4} />}
          <G clipPath="url(#liquid)">
            <Rect width={width} height={HEIGHT} fill={fill} />
            {!still &&
              frame.bubbles.map((b, i) => (
                <Circle key={i} cx={b.x} cy={b.y} r={b.r} opacity={0.28} fill={onFill} />
              ))}
            {marks(onFill)}
          </G>
        </Svg>
      )}
    </View>
  );
}
