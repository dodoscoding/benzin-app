import { useMemo } from 'react';
import { useWindowDimensions } from 'react-native';
import { yearsOf } from './carFinder';
import { Choice, Row } from './ui';

export function YearStep({
  model,
  year,
  onYear,
}: {
  model: string;
  year?: number;
  onYear: (year: number) => void;
}) {
  // Four to a row, and fewer with large text.
  const { fontScale } = useWindowDimensions();
  const years = useMemo(() => yearsOf(model, new Date().getFullYear()), [model]);
  return (
    <Row>
      {years.map((y) => (
        <Choice
          key={y}
          label={String(y)}
          selected={y === year}
          onPress={() => onYear(y)}
          basis={68 * Math.max(1, fontScale)}
        />
      ))}
    </Row>
  );
}
