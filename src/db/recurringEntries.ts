import type { SQLiteDatabase } from 'expo-sqlite';
import { nextDueDate, toDateStr, type Freq } from '../logic/recurrence';
import type { TxType } from '../types';

interface PendingRule {
  type: TxType;
  amount: number;
  category_id: number;
  account_id: number;
  freq: Freq;
  day: number;
  note: string;
  start_date: string;
  last_generated: string | null;
}

type RecurrenceDatabase = Pick<SQLiteDatabase, 'getAllSync' | 'getFirstSync' | 'runSync' | 'withTransactionSync'>;

const BATCH_LIMIT = 500;

export function generatePendingRecurrences(db: RecurrenceDatabase, today: string): number {
  const ids = db.getAllSync<{ id: number }>('SELECT id FROM recurrences WHERE active = 1 ORDER BY id');
  const timestamp = new Date().toISOString();
  let created = 0;

  for (const { id } of ids) {
    let count = 0;
    try {
      db.withTransactionSync(() => {
        const rule = db.getFirstSync<PendingRule>(`
          SELECT r.* FROM recurrences r
          JOIN categories c ON c.id = r.category_id
          JOIN accounts a ON a.id = r.account_id
          WHERE r.id = ? AND r.active = 1
        `, id);
        if (!rule || rule.start_date > today || (rule.last_generated && rule.last_generated >= today)) return;

        let cursor = rule.last_generated ?? previousDay(rule.start_date);
        while (count < BATCH_LIMIT) {
          const due = nextDueDate(rule.freq, rule.day, cursor);
          if (due <= cursor || due > today) break;
          db.runSync(
            'INSERT INTO transactions (type, amount, category_id, account_id, date, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            rule.type, rule.amount, rule.category_id, rule.account_id, due, rule.note, timestamp, timestamp,
          );
          cursor = due;
          count++;
        }
        if (count > 0) db.runSync('UPDATE recurrences SET last_generated = ? WHERE id = ?', cursor, id);
      });
      created += count;
    } catch (error) {
      // A failed rule rolls back on its own and leaves the remaining rules eligible.
      console.warn(`周期规则 ${id} 入账失败`, error);
    }
  }
  return created;
}

function previousDay(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return toDateStr(new Date(year, month - 1, day - 1));
}
