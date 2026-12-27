import type { SavedHistory } from '../db/history';
type Logs = Pick<SavedHistory, 'fillUps' | 'odometerReadings' | 'levelReadings'>;
export type RecordItem = Logs[keyof Logs][number];
export type RecordFilter = 'all' | 'fill' | 'reading' | 'level';
export function records(history: Logs, filter: RecordFilter): RecordItem[] {
  const items: RecordItem[] = [];
  if (filter === 'all' || filter === 'fill') items.push(...history.fillUps);
  if (filter === 'all' || filter === 'reading') items.push(...history.odometerReadings);
  if (filter === 'all' || filter === 'level') items.push(...history.levelReadings);
  return items.sort((a, b) => b.time - a.time);
}
