import type { SQLiteDatabase } from 'expo-sqlite';

// Copy data into the app's own schema. Never import schema objects from a selected file.
const ledgerTables = [
  ['categories', 'id, name, icon, type, parent_id, sort, is_custom'],
  ['accounts', 'id, name, icon, init_balance, sort, hidden'],
  ['transactions', 'id, type, amount, category_id, account_id, date, note, created_at, updated_at'],
  ['budgets', 'id, category_id, amount'],
  ['recurrences', 'id, name, type, amount, category_id, account_id, freq, day, note, start_date, active, last_generated'],
  ['meta', 'key, value'],
] as const;
const ledgerTableNames = ledgerTables.map(([name]) => `'${name}'`).join(', ');

type RestoreDatabase = Pick<SQLiteDatabase, 'execSync' | 'getAllSync' | 'getFirstSync' | 'runSync' | 'withTransactionSync'>;

export function restoreLedger(db: RestoreDatabase, stagedPath: string, saveRollback: () => void): void {
  db.runSync('ATTACH DATABASE ? AS incoming', stagedPath);
  try {
    const tables = db.getAllSync<{ name: string; type: string }>('PRAGMA incoming.table_list');
    if (!ledgerTables.every(([name]) => tables.some((table) => table.name === name && table.type === 'table'))) {
      throw new Error('所选文件不是完整的啥子记账备份');
    }
    const check = db.getFirstSync<{ quick_check: string }>('PRAGMA incoming.quick_check(1)');
    if (check?.quick_check !== 'ok') throw new Error('备份文件已损坏');
    for (const [name, columns] of ledgerTables) {
      db.getAllSync(`SELECT ${columns} FROM incoming.${name} LIMIT 0`);
    }
    if (db.getFirstSync('PRAGMA incoming.foreign_key_check')) throw new Error('备份含有无效的账单引用');

    saveRollback();
    db.withTransactionSync(() => {
      for (const [name] of [...ledgerTables].reverse()) {
        db.execSync(`DELETE FROM main.${name}`);
      }
      for (const [name, columns] of ledgerTables) {
        db.execSync(`INSERT INTO main.${name} (${columns}) SELECT ${columns} FROM incoming.${name}`);
      }
      // Keep previously allocated IDs, including IDs of records deleted before the backup.
      db.execSync(`
        UPDATE main.sqlite_sequence AS current
        SET seq = max(current.seq, coalesce((
          SELECT max(saved.seq) FROM incoming.sqlite_sequence AS saved WHERE saved.name = current.name
        ), current.seq))
        WHERE current.name IN (${ledgerTableNames});
        INSERT INTO main.sqlite_sequence (name, seq)
        SELECT saved.name, max(saved.seq) FROM incoming.sqlite_sequence AS saved
        WHERE saved.name IN (${ledgerTableNames})
          AND NOT EXISTS (SELECT 1 FROM main.sqlite_sequence AS current WHERE current.name = saved.name)
        GROUP BY saved.name;
      `);
    });
  } finally {
    db.execSync('DETACH DATABASE incoming');
  }
}
