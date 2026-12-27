import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { useColors } from '../screens/colors';
import { yearsOf } from './carFinder';
import { chipShare, mix } from './tone';
import { Choice, Row } from './ui';

export function YearStep({
  model,
  year,
  tone,
  onYear,
}: {
  model: string;
  year?: number;
  tone: string;
  onYear: (year: number) => void;
}) {
  const c = useColors();
  // Four to a row, and fewer with large text.
  const { fontScale } = useWindowDimensions();
  const years = useMemo(() => yearsOf(model, new Date().getFullYear()), [model]);
  return (
    <Row>
      {years.map((y, i) => (
        <Choice
          key={y}
          label={String(y)}
          selected={y === year}
          onPress={() => onYear(y)}
          basis={68 * Math.max(1, fontScale)}
          background={mix(tone, c.panel, chipShare(i, years.length))}
        />
      ))}
    </Row>
  );
}
