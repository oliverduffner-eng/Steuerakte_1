/** Geprüftes Lesen und Schreiben: Fehler werden zu klaren Meldungen, nie verschluckt. */
import { SpeicherFehler, type Db, type Parameter } from './schnittstelle';

export async function schreibe(db: Db, sql: string, params: Parameter[], erwartet: number, meldung: string) {
  let ergebnis: { changes: number };
  try {
    ergebnis = await db.runAsync(sql, params);
  } catch (e) {
    throw new SpeicherFehler(meldung, e);
  }
  if (ergebnis.changes !== erwartet) {
    throw new SpeicherFehler(`${meldung} (erwartet ${erwartet} Änderung(en), tatsächlich ${ergebnis.changes}).`);
  }
}

export async function lese<T>(f: () => Promise<T>, meldung: string): Promise<T> {
  try {
    return await f();
  } catch (e) {
    throw new SpeicherFehler(meldung, e);
  }
}
