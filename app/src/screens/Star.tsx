import Svg, { Path } from 'react-native-svg';

// The star of the app icon, traced from docs/brand/benzin-logo.png on its own 1254 grid.
const STAR =
  'M605 394L652 506 929 318 748 612 843 668 687 712 643 860 592 767 384 932 506 690 384 637 531 574Z';

/** The white star, cut to its own edges. */
export function Star({ width }: { width: number }) {
  return (
    <Svg width={width} height={(width * 638) / 569} viewBox="372 306 569 638">
      <Path d={STAR} fill="#fff" stroke="#fff" strokeWidth={24} strokeLinejoin="round" />
    </Svg>
  );
}
