/**
 * Die Teile von expo-sqlite, die die App nutzt. `SQLiteDatabase` aus
 * expo-sqlite erfüllt diese Schnittstelle; in den Tests steht eine echte
 * SQLite-Datenbank aus Node dahinter (src/db/__tests__/testDb.ts).
 */
export type Parameter = string | number | null;

export interface Db {
  execAsync(sql: string): Promise<void>;
  runAsync(sql: string, params: Parameter[]): Promise<{ changes: number }>;
  getFirstAsync<T>(sql: string, params?: Parameter[]): Promise<T | null>;
  getAllAsync<T>(sql: string, params?: Parameter[]): Promise<T[]>;
  withTransactionAsync(aufgabe: () => Promise<void>): Promise<void>;
}

/** Fehler, den der Nutzer als klare Meldung sieht. */
export class SpeicherFehler extends Error {
  constructor(nachricht: string, readonly ursache?: unknown) {
    super(nachricht);
    this.name = 'SpeicherFehler';
  }
}
