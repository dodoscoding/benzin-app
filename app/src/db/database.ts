import { openDatabaseSync } from 'expo-sqlite';
import { migrate } from './migrations';

// The name dates from the drive test. Another name would leave the trips recorded so far behind.
export const db = openDatabaseSync('drive-test.db');

db.execSync('PRAGMA journal_mode = WAL');
migrate(db);
