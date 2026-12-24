import type { SavedHistory } from '../db/history';
type Logs = Pick<SavedHistory, 'fillUps' | 'odometerReadings'>;
export type RecordItem = Logs[keyof Logs][number];
export function records(history: Logs, filter: 'all' | 'fill' | 'reading'): RecordItem[] {
  const items: RecordItem[] = [];
  if (filter !== 'reading') items.push(...history.fillUps);
  if (filter !== 'fill') items.push(...history.odometerReadings);
  return items.sort((a, b) => b.time - a.time);
}
