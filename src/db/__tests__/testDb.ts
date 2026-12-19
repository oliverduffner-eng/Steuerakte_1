/**
 * Test-Datenbank: echte SQLite-Datenbank im Arbeitsspeicher (node:sqlite),
 * mit derselben Schnittstelle wie expo-sqlite.
 */
import { randomUUID } from 'node:crypto';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { DatabaseSync } = require('node:sqlite');
import type { Db, Parameter } from '../schnittstelle';
import type { Umgebung } from '../repository';

export function neueTestDb(pfad = ':memory:'): Db & { schliessen(): void } {
  const roh = new DatabaseSync(pfad);
  const plain = <T>(x: unknown): T => (x == null ? (x as T) : ({ ...(x as object) } as T));
  return {
    async execAsync(sql: string) {
      roh.exec(sql);
    },
    async runAsync(sql: string, params: Parameter[]) {
      const r = roh.prepare(sql).run(...params);
      return { changes: Number(r.changes) };
    },
    async getFirstAsync<T>(sql: string, params: Parameter[] = []) {
      const r = roh.prepare(sql).get(...params);
      return r === undefined ? null : plain<T>(r);
    },
    async getAllAsync<T>(sql: string, params: Parameter[] = []) {
      return roh.prepare(sql).all(...params).map((r: unknown) => plain<T>(r));
    },
    async withTransactionAsync(aufgabe: () => Promise<void>) {
      roh.exec('BEGIN');
      try {
        await aufgabe();
        roh.exec('COMMIT');
      } catch (e) {
        roh.exec('ROLLBACK');
        throw e;
      }
    },
    schliessen() {
      roh.close();
    },
  };
}

export function testUmgebung(db: Db, startZeit = Date.UTC(2026, 11, 19, 10, 0, 0)): Umgebung {
  let t = startZeit;
  return {
    db,
    neueId: () => randomUUID(),
    // jede Abfrage eine Sekunde später, damit die Reihenfolge eindeutig ist
    jetzt: () => new Date((t += 1000)).toISOString(),
  };
}

it('Test-Datenbank funktioniert', async () => {
  const db = neueTestDb();
  await db.execAsync('CREATE TABLE t (a INTEGER)');
  await db.runAsync('INSERT INTO t VALUES (?)', [1]);
  expect(await db.getFirstAsync<{ a: number }>('SELECT a FROM t', [])).toEqual({ a: 1 });
  db.schliessen();
});
