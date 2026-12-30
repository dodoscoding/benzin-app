import { db } from './database';

/**
 * Empties every table, all or none. The list comes from the database, so that a table added later
 * can't be forgotten. Of `sqlite_sequence`, which tells how many rows there were, only the station
 * questions' count stays: their numbers are never used again, so that an old notification can't
 * answer a new question.
 */
export function emptyTables(): void {
  db.withTransactionSync(() => {
    // Else the order of the tables would matter.
    db.execSync('PRAGMA defer_foreign_keys = ON');
    const tables = db.getAllSync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite%'",
    );
    for (const { name } of tables) db.execSync(`DELETE FROM "${name}"`);
    // Deleting the entries has just noted their names here.
    db.execSync('DELETE FROM removed_entry');
    db.execSync("DELETE FROM sqlite_sequence WHERE name <> 'station_question'");
  });
}

/**
 * Removes deleted rows from the database's files too: rewrites the database, then empties the
 * write-ahead log, which still holds what was written before.
 */
export function compactDatabase(): void {
  db.execSync('VACUUM');
  const log = db.getFirstSync<{ busy: number }>('PRAGMA wal_checkpoint(TRUNCATE)');
  if (log?.busy) throw new Error('The write-ahead log is still in use');
}
